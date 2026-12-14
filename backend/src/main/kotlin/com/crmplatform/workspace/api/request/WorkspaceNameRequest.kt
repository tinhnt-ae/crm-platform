package com.crmplatform.workspace.api.request

/** Name rules (trim, 1-100 characters) are enforced in the domain, after trimming. */
data class WorkspaceNameRequest(
  val name: String? = null,
)
