package com.crmplatform.audit.domain

import com.crmplatform.common.domain.MessageKeyException

class InvalidAuditInputException(
  messageKey: String,
  args: List<Any> = emptyList(),
) : MessageKeyException(messageKey, args)
