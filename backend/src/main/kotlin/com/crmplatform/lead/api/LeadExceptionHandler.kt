package com.crmplatform.lead.api

import com.crmplatform.auth.api.ErrorResponse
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
class LeadExceptionHandler {
  @ExceptionHandler(LeadNotFoundException::class)
  fun notFound() = error(HttpStatus.NOT_FOUND, "not_found", "Lead not found")

  @ExceptionHandler(LeadOwnerNotFoundException::class)
  fun ownerNotFound() = error(HttpStatus.NOT_FOUND, "owner_not_found", "Owner is not a member of the workspace")

  @ExceptionHandler(LeadAlreadyConvertedException::class)
  fun alreadyConverted() = error(HttpStatus.CONFLICT, "lead_already_converted", "Lead is already converted")

  @ExceptionHandler(LeadLostException::class)
  fun lost() = error(HttpStatus.CONFLICT, "lead_lost", "Reopen the lead before converting it")

  @ExceptionHandler(LeadConvertedException::class)
  fun converted() = error(HttpStatus.CONFLICT, "lead_converted", "A converted lead cannot be changed")

  @ExceptionHandler(InvalidLeadInputException::class)
  fun invalidInput(ex: InvalidLeadInputException): ResponseEntity<ErrorResponse> {
    val message = ex.message ?: "invalid input"
    return error(HttpStatus.BAD_REQUEST, "validation_failed", message)
  }

  private fun error(
    status: HttpStatus,
    code: String,
    message: String,
  ) = ResponseEntity.status(status).body(ErrorResponse(code, message))
}
