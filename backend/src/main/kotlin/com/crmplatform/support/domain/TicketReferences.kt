package com.crmplatform.support.domain

import com.crmplatform.contact.domain.ContactStatus
import com.crmplatform.contact.domain.ContactStore
import com.crmplatform.customer.domain.CustomerStatus
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.workspace.domain.MemberStore
import java.util.UUID

/** Checks that the customer, contact and assignee a ticket points at exist in the same workspace. */
class TicketReferences(
  private val customers: CustomerStore,
  private val contacts: ContactStore,
  private val members: MemberStore,
) {
  fun requireActiveCustomer(
    workspaceId: UUID,
    customerId: UUID,
  ) {
    val customer = customers.find(workspaceId, customerId) ?: throw TicketCustomerNotFoundException()
    if (customer.status == CustomerStatus.ARCHIVED) throw TicketCustomerArchivedException()
  }

  /** The contact must be active and belong to the ticket's customer. */
  fun requireContact(
    workspaceId: UUID,
    fields: TicketFields,
  ) {
    val contactId = fields.contactId ?: return
    val contact = contacts.find(workspaceId, contactId)
    if (contact == null || contact.status != ContactStatus.ACTIVE || contact.customerId != fields.customerId) {
      throw TicketContactNotFoundException()
    }
  }

  fun requireAssigneeMember(
    workspaceId: UUID,
    assigneeId: UUID?,
  ) {
    if (assigneeId != null && members.find(workspaceId, assigneeId) == null) throw TicketAssigneeNotFoundException()
  }
}
