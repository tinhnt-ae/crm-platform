package com.crmplatform.workspace.api.mapper

import com.crmplatform.workspace.api.response.WorkspaceResponse
import com.crmplatform.workspace.domain.WorkspaceView

fun WorkspaceView.toResponse() = WorkspaceResponse(id, name, role, createdAt)
