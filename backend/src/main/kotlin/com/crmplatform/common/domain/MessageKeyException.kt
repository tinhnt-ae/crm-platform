package com.crmplatform.common.domain

/**
 * A rule violation whose user-facing text lives in `messages.properties`. The domain only names the key and its
 * arguments; the API layer resolves them, so the domain never depends on Spring web or `MessageSource`.
 */
open class MessageKeyException(
  val messageKey: String,
  val args: List<Any> = emptyList(),
) : RuntimeException(messageKey)
