package com.crmplatform

import org.springframework.boot.fromApplication
import org.springframework.boot.with

fun main(args: Array<String>) {
  fromApplication<CrmApplication>().with(TestcontainersConfiguration::class).run(*args)
}
