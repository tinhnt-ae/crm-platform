package com.crmplatform.deal.domain

import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.audit.domain.changedFields
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.domain.UserDirectory
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.UUID

const val DEAL_TITLE_MAX = 200
const val DEAL_SEARCH_MAX = 100
const val DEAL_PAGE_SIZE_MAX = 100
const val DEAL_BOARD_CARD_CAP = 50
const val CLOSING_SOON_DAYS = 7L
private val AMOUNT_MAX = BigDecimal("999999999.99")

/**
 * Deal rules. Everyone in a workspace may read; Owner, Admin, Sales and Support may write; Viewer may not.
 * A deal belongs to a customer of the workspace; its contact (of that customer), originating lead and owner
 * (a member) are optional. The stage changes only through [changeStage], which records a history row.
 * Re-pointing a deal to an archived customer is refused; archiving a customer leaves its deals alone.
 */
@Transactional
class DealService(
  private val deals: DealStore,
  private val references: DealReferences,
  private val users: UserDirectory,
  private val access: WorkspaceAccess,
  private val clock: Clock,
  private val audit: AuditTrail,
) {
  @Transactional(readOnly = true)
  fun list(
    actorId: UUID,
    workspaceId: UUID,
    filter: DealFilter,
    page: Int,
    size: Int,
  ): DealPage {
    access.require(workspaceId, actorId, Role.VIEWER)
    val problem =
      when {
        page < 0 || size < 1 || size > DEAL_PAGE_SIZE_MAX -> {
          InvalidDealInputException("common.validation.invalidPaging", listOf(DEAL_PAGE_SIZE_MAX))
        }

        filter.unassigned && filter.ownerId != null -> {
          InvalidDealInputException("common.validation.ownerUnassignedConflict")
        }

        (filter.search?.length ?: 0) > DEAL_SEARCH_MAX -> {
          InvalidDealInputException("common.validation.maxLength", listOf("search", DEAL_SEARCH_MAX))
        }

        else -> {
          null
        }
      }
    if (problem != null) throw problem
    val result = deals.list(workspaceId, filter, page, size)
    return result.copy(items = enrich(result.items))
  }

  @Transactional(readOnly = true)
  fun board(
    actorId: UUID,
    workspaceId: UUID,
    ownerId: UUID?,
    unassigned: Boolean,
  ): DealBoard {
    access.require(workspaceId, actorId, Role.VIEWER)
    if (unassigned && ownerId != null) throw InvalidDealInputException("common.validation.ownerUnassignedConflict")
    val monthStart =
      LocalDate
        .now(clock)
        .withDayOfMonth(1)
        .atStartOfDay()
        .toInstant(ZoneOffset.UTC)
    val monthEnd =
      LocalDate
        .now(clock)
        .withDayOfMonth(1)
        .plusMonths(1)
        .atStartOfDay()
        .toInstant(ZoneOffset.UTC)
    val board = deals.board(workspaceId, ownerId, unassigned, DEAL_BOARD_CARD_CAP, monthStart, monthEnd)
    val all = enrich(board.columns.flatMap { it.deals }).associateBy { it.id }
    return board.copy(
      columns =
        board.columns.map { column ->
          column.copy(deals = column.deals.map { all.getValue(it.id) })
        },
    )
  }

  @Transactional(readOnly = true)
  fun get(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ): Deal {
    access.require(workspaceId, actorId, Role.VIEWER)
    val deal = deals.find(workspaceId, id) ?: throw DealNotFoundException()
    return enrich(listOf(deal)).single()
  }

  @Transactional(readOnly = true)
  fun history(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ): List<DealStageChange> {
    access.require(workspaceId, actorId, Role.VIEWER)
    if (deals.find(workspaceId, id) == null) throw DealNotFoundException()
    return deals.history(workspaceId, id)
  }

  fun create(
    actorId: UUID,
    workspaceId: UUID,
    input: DealInput,
  ): Deal {
    access.require(workspaceId, actorId, Role.SALES)
    val fields = validate(input)
    references.requireActiveCustomer(workspaceId, fields.customerId)
    references.requireContact(workspaceId, fields)
    references.requireLead(workspaceId, fields.leadId)
    references.requireOwnerMember(workspaceId, fields.ownerId)
    val created = deals.insert(workspaceId, fields)
    audit.record(workspaceId, actorId, AuditEntityType.DEAL, created.id, AuditAction.CREATED)
    return enrich(listOf(created)).single()
  }

  fun update(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    input: DealInput,
  ): Deal {
    access.require(workspaceId, actorId, Role.SALES)
    val fields = validate(input)
    val current = deals.findForUpdate(workspaceId, id) ?: throw DealNotFoundException()
    // Unchanged references are not re-checked, so deals on archived customers or departed owners stay editable.
    if (fields.customerId != current.customerId) references.requireActiveCustomer(workspaceId, fields.customerId)
    if (fields.contactId != current.contactId ||
      fields.customerId != current.customerId
    ) {
      references.requireContact(workspaceId, fields)
    }
    if (fields.leadId != current.leadId) references.requireLead(workspaceId, fields.leadId)
    if (fields.ownerId != current.ownerId) references.requireOwnerMember(workspaceId, fields.ownerId)
    val updated = deals.update(workspaceId, id, fields) ?: throw DealNotFoundException()
    val changed =
      changedFields(
        Triple("title", current.title, fields.title),
        Triple("customerId", current.customerId, fields.customerId),
        Triple("contactId", current.contactId, fields.contactId),
        Triple("leadId", current.leadId, fields.leadId),
        Triple("ownerId", current.ownerId, fields.ownerId),
        Triple("amount", current.amount?.stripTrailingZeros(), fields.amount?.stripTrailingZeros()),
        Triple("expectedCloseDate", current.expectedCloseDate, fields.expectedCloseDate),
      )
    audit.recordUpdate(workspaceId, actorId, AuditEntityType.DEAL, id, changed)
    return enrich(listOf(updated)).single()
  }

  /** Moves a deal to any stage. A move to the stage it already has changes nothing and records nothing. */
  fun changeStage(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    stage: DealStage?,
  ): Deal {
    val view = access.require(workspaceId, actorId, Role.SALES)
    val target = stage ?: throw InvalidDealInputException("common.validation.required", listOf("stage"))
    val current = deals.findForUpdate(workspaceId, id) ?: throw DealNotFoundException()
    if (current.stage == target) return enrich(listOf(current)).single()
    // An API key is not a user, so the history row has no author; the audit entry names the key.
    val changedBy = actorId.takeUnless { view.viaApiKey }
    val moved =
      checkNotNull(deals.changeStage(workspaceId, id, target, changedBy, Instant.now(clock))) { "locked deal vanished" }
    audit.record(workspaceId, actorId, AuditEntityType.DEAL, id, AuditAction.STATUS_CHANGED, listOf("stage"))
    return enrich(listOf(moved)).single()
  }

  fun archive(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ) {
    access.require(workspaceId, actorId, Role.SALES)
    // Archiving twice is a success but changes nothing, so only the first call is recorded.
    val wasActive = deals.find(workspaceId, id) != null
    if (!deals.archive(workspaceId, id)) throw DealNotFoundException()
    if (wasActive) audit.record(workspaceId, actorId, AuditEntityType.DEAL, id, AuditAction.ARCHIVED)
  }

  private fun enrich(items: List<Deal>): List<Deal> {
    val ids = items.mapNotNull { it.ownerId }.toSet()
    val emails = if (ids.isEmpty()) emptyMap() else users.emailsOf(ids)
    val today = LocalDate.now(clock)
    return items.map { deal ->
      val soon =
        deal.stage in OPEN_STAGES &&
          deal.expectedCloseDate?.let { !it.isBefore(today) && !it.isAfter(today.plusDays(CLOSING_SOON_DAYS)) } == true
      deal.copy(ownerEmail = deal.ownerId?.let(emails::get), closingSoon = soon)
    }
  }

  private fun validate(input: DealInput): DealFields {
    val title = input.title?.trim().orEmpty()
    val customerId = input.customerId
    val amount = input.amount
    val problem =
      when {
        title.isEmpty() -> {
          InvalidDealInputException("common.validation.required", listOf("title"))
        }

        title.length > DEAL_TITLE_MAX -> {
          InvalidDealInputException("common.validation.maxLength", listOf("title", DEAL_TITLE_MAX))
        }

        customerId == null -> {
          InvalidDealInputException("common.validation.required", listOf("customerId"))
        }

        amount != null && amount.signum() < 0 -> {
          InvalidDealInputException("deal.validation.amountNegative")
        }

        amount != null && amount > AMOUNT_MAX -> {
          InvalidDealInputException("deal.validation.amountMax", listOf(AMOUNT_MAX))
        }

        amount != null && amount.stripTrailingZeros().scale() > 2 -> {
          InvalidDealInputException("deal.validation.amountScale")
        }

        else -> {
          null
        }
      }
    if (problem != null) throw problem
    return DealFields(
      title,
      checkNotNull(customerId),
      input.contactId,
      input.leadId,
      input.ownerId,
      amount?.setScale(2, RoundingMode.HALF_UP),
      input.expectedCloseDate,
    )
  }
}

/** Raw, unvalidated input. Validation runs after authorization so outsiders learn nothing. */
data class DealInput(
  val title: String?,
  val customerId: UUID?,
  val contactId: UUID?,
  val leadId: UUID?,
  val ownerId: UUID?,
  val amount: BigDecimal?,
  val expectedCloseDate: LocalDate?,
)
