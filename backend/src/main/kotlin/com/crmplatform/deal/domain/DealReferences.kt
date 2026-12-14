package com.crmplatform.deal.domain

import com.crmplatform.contact.domain.ContactStatus
import com.crmplatform.contact.domain.ContactStore
import com.crmplatform.customer.domain.CustomerStatus
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.lead.domain.LeadStore
import com.crmplatform.workspace.domain.MemberStore
import java.util.UUID

/** Checks that the customer, contact, lead and owner a deal points at exist in the same workspace. */
class DealReferences(
  private val customers: CustomerStore,
  private val contacts: ContactStore,
  private val leads: LeadStore,
  private val members: MemberStore,
) {
  fun requireActiveCustomer(
    workspaceId: UUID,
    customerId: UUID,
  ) {
    val customer = customers.find(workspaceId, customerId) ?: throw DealCustomerNotFoundException()
    if (customer.status == CustomerStatus.ARCHIVED) throw DealCustomerArchivedException()
  }

  /** The contact must be active and belong to the deal's customer. */
  fun requireContact(
    workspaceId: UUID,
    fields: DealFields,
  ) {
    val contactId = fields.contactId ?: return
    val contact = contacts.find(workspaceId, contactId)
    if (contact == null || contact.status != ContactStatus.ACTIVE || contact.customerId != fields.customerId) {
      throw DealContactNotFoundException()
    }
  }

  fun requireLead(
    workspaceId: UUID,
    leadId: UUID?,
  ) {
    if (leadId != null && leads.find(workspaceId, leadId) == null) throw DealLeadNotFoundException()
  }

  fun requireOwnerMember(
    workspaceId: UUID,
    ownerId: UUID?,
  ) {
    if (ownerId != null && members.find(workspaceId, ownerId) == null) throw DealOwnerNotFoundException()
  }
}
