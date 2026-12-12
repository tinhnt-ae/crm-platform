package com.crmplatform.config

import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.context.annotation.Profile
import org.springframework.core.annotation.Order
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.web.SecurityFilterChain

/** Makes OpenAPI docs and Swagger UI public in the `local` profile only. */
@Configuration
@Profile("local")
class LocalDocsSecurityConfig {
  @Bean
  @Order(1)
  fun docsSecurityFilterChain(http: HttpSecurity): SecurityFilterChain =
    http
      .securityMatcher("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html")
      .authorizeHttpRequests { it.anyRequest().permitAll() }
      .csrf { it.disable() }
      .build()
}
