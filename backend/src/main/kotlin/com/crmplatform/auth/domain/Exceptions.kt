package com.crmplatform.auth.domain

class InvalidCredentialsException : RuntimeException("Invalid credentials")

class InvalidTokenException : RuntimeException("Invalid or expired token")

class EmailAlreadyRegisteredException : RuntimeException("Email already registered")

class TooManyAttemptsException : RuntimeException("Too many attempts, try again later")
