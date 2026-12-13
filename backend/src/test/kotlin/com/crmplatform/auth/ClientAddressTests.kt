package com.crmplatform.auth

import com.crmplatform.auth.domain.ClientAddress
import org.junit.jupiter.api.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals

class ClientAddressTests {
  @Test
  fun `ipv4 is used as is`() {
    assertEquals("203.0.113.9", ClientAddress.key("203.0.113.9"))
  }

  @Test
  fun `ipv6 addresses in one 64 share a key and other 64s do not`() {
    val a = ClientAddress.key("2001:db8:1:2:aaaa:bbbb:cccc:dddd")
    val b = ClientAddress.key("2001:db8:1:2::1")
    val c = ClientAddress.key("2001:db8:1:3::1")
    assertEquals(a, b)
    assertNotEquals(a, c)
  }

  @Test
  fun `ipv4-mapped ipv6 maps to the ipv4 key`() {
    assertEquals("203.0.113.9", ClientAddress.key("::ffff:203.0.113.9"))
  }

  @Test
  fun `zone ids and unparseable values never throw`() {
    ClientAddress.key("fe80::1%eth0")
    assertEquals("not:an:ip", ClientAddress.key("not:an:ip"))
  }
}
