package com.crmplatform.activity.domain

import com.crmplatform.contact.domain.ContactStatus
import com.crmplatform.contact.domain.ContactStore
import com.crmplatform.customer.domain.CustomerStatus
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.deal.domain.DealStore
import com.crmplatform.lead.domain.LeadStore
import com.crmplatform.workspace.domain.MemberStore
import java.util.UUID

/** Checks that the customer, contact, lead, deal and assignee an activity points at exist in its workspace. */
class ActivityReferences(
  private val customers: CustomerStore,
  private val contacts: ContactStore,
  private val leads: LeadStore,
  private val deals: DealStore,
  private val members: MemberStore,
) {
  fun requireLinks(
    workspaceId: UUID,
    fields: ActivityFields,
  ) {
    fields.customerId?.let { requireCustomer(workspaceId, it) }
    fields.contactId?.let { requireContact(workspaceId, it, fields.customerId) }
    fields.leadId?.let { if (leads.find(workspaceId, it) == null) throw ActivityLeadNotFoundException() }
    fields.dealId?.let { if (deals.find(workspaceId, it) == null) throw ActivityDealNotFoundException() }
  }

  private fun requireCustomer(
    workspaceId: UUID,
    id: UUID,
  ) {
    val customer = customers.find(workspaceId, id)
    if (customer == null || customer.status == CustomerStatus.ARCHIVED) throw ActivityCustomerNotFoundException()
  }

  /** The contact must be active and, when the activity names a customer, belong to it. */
  private fun requireContact(
    workspaceId: UUID,
    id: UUID,
    customerId: UUID?,
  ) {
    val contact = contacts.find(workspaceId, id)
    val wrongCustomer = customerId != null && contact?.customerId != customerId
    if (contact == null || contact.status != ContactStatus.ACTIVE || wrongCustomer) {
      throw ActivityContactNotFoundException()
    }
  }

  fun requireAssignee(
    workspaceId: UUID,
    assigneeId: UUID?,
  ) {
    if (assigneeId != null && members.find(workspaceId, assigneeId) == null) throw ActivityAssigneeNotFoundException()
  }
}
