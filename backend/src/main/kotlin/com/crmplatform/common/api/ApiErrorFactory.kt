package com.crmplatform.common.api

import com.crmplatform.common.api.response.ErrorResponse
import com.crmplatform.common.domain.MessageKeyException
import org.springframework.context.MessageSource
import org.springframework.context.i18n.LocaleContextHolder
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.stereotype.Component

/** Builds the project's error body from a stable code and a `messages.properties` key. */
@Component
class ApiErrorFactory(
  private val messages: MessageSource,
) {
  fun build(
    status: HttpStatus,
    code: String,
    key: String,
    vararg args: Any,
  ): ResponseEntity<ErrorResponse> {
    // Numbers are rendered plainly (5000, not 5,000) so the text matches the previous literals.
    val plain = args.map { if (it is Number) it.toString() else it }.toTypedArray()
    val text = messages.getMessage(key, plain, LocaleContextHolder.getLocale())
    return ResponseEntity.status(status).body(ErrorResponse(code, text))
  }

  fun validation(ex: MessageKeyException): ResponseEntity<ErrorResponse> {
    val args = ex.args.toTypedArray()
    return build(HttpStatus.BAD_REQUEST, "validation_failed", ex.messageKey, *args)
  }
}
