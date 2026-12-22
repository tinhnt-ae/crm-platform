package com.crmplatform.workspace.api.mapper

import com.crmplatform.workspace.api.response.ApiKeyResponse
import com.crmplatform.workspace.api.response.CreatedApiKeyResponse
import com.crmplatform.workspace.domain.ApiKey
import com.crmplatform.workspace.domain.IssuedApiKey

fun ApiKey.toResponse() = ApiKeyResponse(id, name, role, prefix, createdAt, lastUsedAt, revokedAt)

fun IssuedApiKey.toResponse() = CreatedApiKeyResponse(key.id, key.name, key.role, key.prefix, key.createdAt, secret)
