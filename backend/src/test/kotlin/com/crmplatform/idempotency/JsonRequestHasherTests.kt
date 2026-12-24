package com.crmplatform.idempotency

import com.crmplatform.activity.api.request.ActivityRequest
import com.crmplatform.activity.domain.ActivityType
import com.crmplatform.customer.api.request.CustomerRequest
import com.crmplatform.idempotency.domain.CreateOperation
import com.crmplatform.idempotency.infrastructure.JsonRequestHasher
import com.crmplatform.order.api.request.OrderItemRequest
import com.crmplatform.order.api.request.OrderRequest
import com.crmplatform.support.api.request.TicketMessageRequest
import com.crmplatform.support.api.request.TicketRequest
import com.crmplatform.support.domain.TicketPriority
import org.junit.jupiter.api.Test
import java.math.BigDecimal
import java.security.MessageDigest
import java.time.Instant
import java.util.UUID
import kotlin.test.assertContentEquals
import kotlin.test.assertEquals
import kotlin.test.assertFalse

class JsonRequestHasherTests {
  private class Before(
    val name: String,
    val price: BigDecimal,
  )

  private class After(
    val price: BigDecimal,
    val added: String?,
    val name: String,
  )

  private val hasher = JsonRequestHasher()

  private fun hash(payload: Any) = hasher.hash(CreateOperation.ORDER, payload)

  @Test
  fun `field order, decimal form and a new empty field do not change the hash`() {
    val old = hash(Before("Lan", BigDecimal("10.00")))

    assertEquals(32, old.size)
    assertContentEquals(old, hash(After(BigDecimal("10"), null, "Lan")))
  }

  @Test
  fun `the operation, a value and a new filled field change the hash`() {
    val payload = Before("Lan", BigDecimal.TEN)
    val old = hash(payload)

    assertFalse(old.contentEquals(hasher.hash(CreateOperation.CUSTOMER, payload)))
    assertFalse(old.contentEquals(hash(Before("Lan", BigDecimal("10.01")))))
    assertFalse(old.contentEquals(hash(After(BigDecimal.TEN, "x", "Lan"))))
  }

  @Test
  fun `a number with a huge exponent is hashed without expanding it`() {
    assertEquals(32, hash(Before("Lan", BigDecimal("1e999999999"))).size)
  }

  /** Stored keys never expire: if this fails, retries of old requests would be refused, so do not just update it. */
  @Test
  fun `the hashed text of the real requests never changes`() {
    val id = UUID.fromString("3f9a1c2e-0000-4000-8000-000000000001")
    val customer = CustomerRequest(name = "Lan", email = "lan@example.com")
    val items = listOf(OrderItemRequest("Tranh", 2, BigDecimal("1200000.50")))
    val order = OrderRequest(customerId = id, items = items, externalRef = "paperora:co-dau")
    val activity = ActivityRequest(ActivityType.CALL, "Call", dueAt = Instant.parse("2026-12-30T03:00:00Z"))
    val ticket = TicketRequest(subject = "Late", customerId = id, priority = TicketPriority.HIGH)
    val message = listOf(id, TicketMessageRequest("Hi"))

    assertHashed(CreateOperation.CUSTOMER, customer, """{"email":"lan@example.com","name":"Lan"}""")
    assertHashed(
      CreateOperation.ORDER,
      order,
      """{"customerId":"$id","externalRef":"paperora:co-dau",""" +
        """"items":[{"productName":"Tranh","quantity":2,"unitPrice":"1200000.5"}]}""",
    )
    assertHashed(
      CreateOperation.ACTIVITY,
      activity,
      """{"dueAt":"2026-12-30T03:00:00Z","title":"Call","type":"CALL"}""",
    )
    assertHashed(CreateOperation.TICKET, ticket, """{"customerId":"$id","priority":"HIGH","subject":"Late"}""")
    assertHashed(CreateOperation.TICKET_MESSAGE, message, """["$id",{"body":"Hi"}]""")
  }

  private fun assertHashed(
    operation: CreateOperation,
    payload: Any,
    json: String,
  ) {
    val expected = MessageDigest.getInstance("SHA-256").digest("$operation\n$json".toByteArray())
    assertContentEquals(expected, hasher.hash(operation, payload), "$operation")
  }
}
