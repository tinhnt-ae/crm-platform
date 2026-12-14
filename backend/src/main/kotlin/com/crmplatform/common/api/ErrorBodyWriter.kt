package com.crmplatform.common.api

import jakarta.servlet.http.HttpServletResponse
import org.springframework.context.MessageSource
import org.springframework.context.i18n.LocaleContextHolder
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.stereotype.Component

/** Writes the error body straight to the response, for failures raised before any controller (filters, security). */
@Component
class ErrorBodyWriter(
  private val messages: MessageSource,
) {
  fun write(
    response: HttpServletResponse,
    status: HttpStatus,
    code: String,
    key: String,
  ) {
    val text = messages.getMessage(key, null, LocaleContextHolder.getLocale())
    response.status = status.value()
    response.contentType = MediaType.APPLICATION_JSON_VALUE
    response.writer.write("""{"error":"$code","message":"${text.replace("\\", "\\\\").replace("\"", "\\\"")}"}""")
  }
}
