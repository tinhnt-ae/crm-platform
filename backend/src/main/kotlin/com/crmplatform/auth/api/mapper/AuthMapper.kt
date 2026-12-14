package com.crmplatform.auth.api.mapper

import com.crmplatform.auth.api.response.TokenResponse
import com.crmplatform.auth.domain.TokenPair

fun TokenPair.toResponse() = TokenResponse(accessToken, accessTokenExpiresAt, refreshToken)
