package com.crmplatform.order.domain

import com.crmplatform.customer.domain.CustomerStatus
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.deal.domain.Deal
import com.crmplatform.deal.domain.DealStage
import com.crmplatform.deal.domain.DealStore
import java.util.UUID

/** Checks that the customer and deal an order points at exist in the same workspace. */
class OrderReferences(
  private val customers: CustomerStore,
  private val deals: DealStore,
) {
  fun requireActiveCustomer(
    workspaceId: UUID,
    customerId: UUID,
  ) {
    val customer = customers.find(workspaceId, customerId) ?: throw OrderCustomerNotFoundException()
    if (customer.status == CustomerStatus.ARCHIVED) throw OrderCustomerArchivedException()
  }

  /** Locks the deal so two orders for it cannot be created at once. It must be active and WON. */
  fun lockWonDeal(
    workspaceId: UUID,
    dealId: UUID,
  ): Deal {
    val deal = deals.findForUpdate(workspaceId, dealId) ?: throw OrderDealNotFoundException()
    if (deal.stage != DealStage.WON) throw OrderDealNotWonException()
    return deal
  }
}
