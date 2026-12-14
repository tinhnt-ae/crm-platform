package com.crmplatform.customer.api.mapper

import com.crmplatform.customer.api.request.CustomerRequest
import com.crmplatform.customer.api.response.CustomerPageResponse
import com.crmplatform.customer.api.response.CustomerResponse
import com.crmplatform.customer.domain.Customer
import com.crmplatform.customer.domain.CustomerInput
import com.crmplatform.customer.domain.CustomerPage

fun CustomerRequest.toInput() = CustomerInput(name, email, phone, company, notes)

fun Customer.toResponse() =
  CustomerResponse(
    id,
    workspaceId,
    name,
    email,
    phone,
    company,
    notes,
    status,
    createdAt,
    updatedAt,
  )

fun CustomerPage.toResponse() = CustomerPageResponse(items.map { it.toResponse() }, page, size, total)
