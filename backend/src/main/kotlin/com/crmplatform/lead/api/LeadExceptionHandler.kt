package com.crmplatform.lead.api

import com.crmplatform.common.api.ApiErrorFactory
import com.crmplatform.lead.domain.InvalidLeadInputException
import com.crmplatform.lead.domain.LeadAlreadyConvertedException
import com.crmplatform.lead.domain.LeadConvertedException
import com.crmplatform.lead.domain.LeadLostException
import com.crmplatform.lead.domain.LeadNotFoundException
import com.crmplatform.lead.domain.LeadOwnerNotFoundException
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class LeadExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  @ExceptionHandler(LeadNotFoundException::class)
  fun notFound() = errors.build(HttpStatus.NOT_FOUND, "not_found", "lead.notFound")

  @ExceptionHandler(LeadOwnerNotFoundException::class)
  fun ownerNotFound() = errors.build(HttpStatus.NOT_FOUND, "owner_not_found", "common.ownerNotFound")

  @ExceptionHandler(LeadAlreadyConvertedException::class)
  fun alreadyConverted() = errors.build(HttpStatus.CONFLICT, "lead_already_converted", "lead.alreadyConverted")

  @ExceptionHandler(LeadLostException::class)
  fun lost() = errors.build(HttpStatus.CONFLICT, "lead_lost", "lead.lost")

  @ExceptionHandler(LeadConvertedException::class)
  fun converted() = errors.build(HttpStatus.CONFLICT, "lead_converted", "lead.converted")

  @ExceptionHandler(InvalidLeadInputException::class)
  fun invalidInput(ex: InvalidLeadInputException) = errors.validation(ex)
}
