package com.crmplatform.contact.api.mapper

import com.crmplatform.contact.api.request.ContactRequest
import com.crmplatform.contact.api.response.ContactPageResponse
import com.crmplatform.contact.api.response.ContactResponse
import com.crmplatform.contact.domain.Contact
import com.crmplatform.contact.domain.ContactInput
import com.crmplatform.contact.domain.ContactPage

fun ContactRequest.toInput() = ContactInput(customerId, name, email, phone, jobTitle, notes)

fun Contact.toResponse() =
  ContactResponse(
    id,
    workspaceId,
    customerId,
    name,
    email,
    phone,
    jobTitle,
    notes,
    status,
    createdAt,
    updatedAt,
  )

fun ContactPage.toResponse() = ContactPageResponse(items.map { it.toResponse() }, page, size, total)
