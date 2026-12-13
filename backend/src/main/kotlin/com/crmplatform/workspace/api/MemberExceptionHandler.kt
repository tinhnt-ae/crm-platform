package com.crmplatform.workspace.api

import com.crmplatform.auth.api.ErrorResponse
import com.crmplatform.workspace.domain.AlreadyMemberException
import com.crmplatform.workspace.domain.InvalidMemberInputException
import com.crmplatform.workspace.domain.LastOwnerException
import com.crmplatform.workspace.domain.MemberNotFoundException
import com.crmplatform.workspace.domain.UserNotFoundException
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class MemberExceptionHandler {
  @ExceptionHandler(MemberNotFoundException::class)
  fun memberNotFound() = error(HttpStatus.NOT_FOUND, "not_found", "Member not found")

  @ExceptionHandler(UserNotFoundException::class)
  fun userNotFound() = error(HttpStatus.NOT_FOUND, "user_not_found", "No user with that email")

  @ExceptionHandler(AlreadyMemberException::class)
  fun alreadyMember() = error(HttpStatus.CONFLICT, "already_member", "That user is already a member")

  @ExceptionHandler(LastOwnerException::class)
  fun lastOwner() = error(HttpStatus.CONFLICT, "last_owner", "A workspace needs at least one Owner")

  @ExceptionHandler(InvalidMemberInputException::class)
  fun invalidInput(ex: InvalidMemberInputException): ResponseEntity<ErrorResponse> {
    val message = ex.message ?: "invalid input"
    return error(HttpStatus.BAD_REQUEST, "validation_failed", message)
  }

  private fun error(
    status: HttpStatus,
    code: String,
    message: String,
  ) = ResponseEntity.status(status).body(ErrorResponse(code, message))
}
