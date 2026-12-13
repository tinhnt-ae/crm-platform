package com.crmplatform.customer

import com.crmplatform.IntegrationTest
import com.crmplatform.customer.domain.CustomerFields
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import java.util.concurrent.Callable
import java.util.concurrent.CyclicBarrier
import java.util.concurrent.Executors
import kotlin.test.assertEquals

/** TC-10: parallel creates one below the limit cannot exceed it. */
@IntegrationTest
@AutoConfigureMockMvc
class CustomerLimitConcurrencyTests(
  @Autowired mvc: MockMvc,
  @Autowired private val store: CustomerStore,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val api = CustomerClient(mvc)
  private val rounds = 5
  private val parallel = 4

  @Test
  fun `TC-10 only one of several parallel creates fits under the limit`() {
    repeat(rounds) {
      val owner = workspaces.newUser()
      val ws = workspaces.createId(owner.token, "Race")
      repeat(99) { store.insert(ws, CustomerFields("Seed $it", null, null, null, null)) }

      val pool = Executors.newFixedThreadPool(parallel)
      val statuses =
        try {
          val barrier = CyclicBarrier(parallel)
          (1..parallel)
            .map { n ->
              pool.submit(
                Callable {
                  barrier.await()
                  api
                    .create(owner.token, ws, mapOf("name" to "Racer $n"))
                    .andReturn()
                    .response.status
                },
              )
            }.map { it.get() }
        } finally {
          pool.shutdownNow()
        }

      assertEquals(1, statuses.count { it == 201 }, "statuses: $statuses")
      assertEquals(parallel - 1, statuses.count { it == 409 }, "statuses: $statuses")
      assertEquals(100, store.countActive(ws))
    }
  }
}
