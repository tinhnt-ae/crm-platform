package com.crmplatform.config

import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.web.SecurityFilterChain

/**
 * Locked down by default: only the health probe is public.
 * Authentication and workspace authorization are added in the auth milestone task.
 */
@Configuration
class SecurityConfig {
  @Bean
  fun securityFilterChain(http: HttpSecurity): SecurityFilterChain =
    http
      .authorizeHttpRequests {
        it.requestMatchers("/actuator/health/**").permitAll()
        it.anyRequest().authenticated()
      }.csrf { it.disable() }
      .build()
}
