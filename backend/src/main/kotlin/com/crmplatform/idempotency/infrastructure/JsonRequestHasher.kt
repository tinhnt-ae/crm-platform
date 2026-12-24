package com.crmplatform.idempotency.infrastructure

import com.crmplatform.idempotency.domain.CreateOperation
import com.crmplatform.idempotency.domain.RequestHasher
import com.fasterxml.jackson.annotation.JsonInclude
import org.springframework.stereotype.Component
import tools.jackson.core.JsonGenerator
import tools.jackson.databind.MapperFeature
import tools.jackson.databind.SerializationContext
import tools.jackson.databind.ValueSerializer
import tools.jackson.databind.json.JsonMapper
import tools.jackson.databind.module.SimpleModule
import tools.jackson.module.kotlin.kotlinModule
import java.math.BigDecimal
import java.security.MessageDigest

/**
 * Hashes the payload as canonical JSON. Its mapper is its own, so changing the API's JSON settings does not change
 * stored hashes. Nulls are left out: keys live for ever, and a new optional field must not turn an old retry into a
 * different request.
 */
@Component
class JsonRequestHasher : RequestHasher {
  private val mapper =
    JsonMapper
      .builder()
      .addModule(kotlinModule())
      .addModule(SimpleModule().addSerializer(BigDecimal::class.java, CanonicalDecimal()))
      .enable(MapperFeature.SORT_PROPERTIES_ALPHABETICALLY)
      // Otherwise constructor parameters keep their declared order, and moving one would change every hash.
      .disable(MapperFeature.SORT_CREATOR_PROPERTIES_FIRST)
      .changeDefaultPropertyInclusion { it.withValueInclusion(JsonInclude.Include.NON_NULL) }
      .build()

  override fun hash(
    operation: CreateOperation,
    payload: Any,
  ): ByteArray =
    MessageDigest
      .getInstance("SHA-256")
      .digest("${operation.name}\n${mapper.writeValueAsString(payload)}".toByteArray(Charsets.UTF_8))
}

/** 10, 10.0 and 10.00 are the same amount. Not the plain form: 1e999999999 would expand to a gigabyte of zeros. */
private class CanonicalDecimal : ValueSerializer<BigDecimal>() {
  override fun serialize(
    value: BigDecimal,
    generator: JsonGenerator,
    context: SerializationContext,
  ) {
    generator.writeString(value.stripTrailingZeros().toString())
  }
}
