package com.crmplatform.auth.domain

class InvalidCredentialsException : RuntimeException()

class InvalidTokenException : RuntimeException()

class EmailAlreadyRegisteredException : RuntimeException()

class TooManyAttemptsException : RuntimeException()
