package com.crmplatform.workspace.api

import com.crmplatform.common.api.ApiErrorFactory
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
class MemberExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  @ExceptionHandler(MemberNotFoundException::class)
  fun memberNotFound() = errors.build(HttpStatus.NOT_FOUND, "not_found", "member.notFound")

  @ExceptionHandler(UserNotFoundException::class)
  fun userNotFound() = errors.build(HttpStatus.NOT_FOUND, "user_not_found", "member.userNotFound")

  @ExceptionHandler(AlreadyMemberException::class)
  fun alreadyMember() = errors.build(HttpStatus.CONFLICT, "already_member", "member.alreadyMember")

  @ExceptionHandler(LastOwnerException::class)
  fun lastOwner() = errors.build(HttpStatus.CONFLICT, "last_owner", "member.lastOwner")

  @ExceptionHandler(InvalidMemberInputException::class)
  fun invalidInput(ex: InvalidMemberInputException) = errors.validation(ex)
}
