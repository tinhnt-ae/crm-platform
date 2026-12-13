package com.crmplatform.auth.domain

import java.net.Inet6Address
import java.net.InetAddress
import java.net.UnknownHostException

/** Turns a client address into a rate-limit key. IPv6 clients are keyed by /64 (one subscriber usually owns a /64). */
object ClientAddress {
  private const val IPV6_PREFIX_BYTES = 8

  fun key(remoteAddr: String): String {
    if (!remoteAddr.contains(':')) return remoteAddr
    return try {
      // A string containing ':' is an IP literal, so this never triggers a DNS lookup.
      when (val address = InetAddress.getByName(remoteAddr)) {
        is Inet6Address -> address.address.take(IPV6_PREFIX_BYTES).joinToString("") { "%02x".format(it) } + "::/64"
        else -> address.hostAddress // IPv4-mapped IPv6 address
      }
    } catch (_: UnknownHostException) {
      remoteAddr
    }
  }
}
