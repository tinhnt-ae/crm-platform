#!/usr/bin/env python3
"""Benchmark set 2: a feature commit ("search customers by name or email") with bugs inside the new code.

Harder than set 1: no existing test is removed (so nothing in the diff points at the bug), the commit message
describes a feature rather than "no behaviour change", and the bugs sit in new code the suite does not cover.
Usage: seed_bugs_set2.py <worktree-root>
"""
import pathlib
import subprocess
import sys

root = pathlib.Path(sys.argv[1])
base = "backend/src/main/kotlin/com/crmplatform/customer/"
svc = base + "domain/CustomerService.kt"
port = base + "domain/CustomerStore.kt"
store = base + "infrastructure/JpaCustomerStore.kt"
repo = base + "infrastructure/CustomerRepository.kt"
ctl = base + "api/CustomerController.kt"
t_api = "backend/src/test/kotlin/com/crmplatform/customer/CustomerApiTests.kt"


def sub(path, old, new):
  p = root / path
  text = p.read_text()
  if text.count(old) != 1:
    sys.exit(f"{path}: expected exactly one match for:\n{old}\nfound {text.count(old)}")
  p.write_text(text.replace(old, new))


# Feature: list accepts an optional q that matches name or email, case-insensitive.
sub(port, "  /** Sorted by name, then id. [page] is zero-based. */\n  fun list(\n    workspaceId: UUID,\n    status: CustomerStatus,\n    page: Int,",
    "  /**\n   * Sorted by name, then id. [page] is zero-based.\n   * [query] keeps customers whose name or email contains it, ignoring case.\n   */\n  fun list(\n    workspaceId: UUID,\n    status: CustomerStatus,\n    query: String?,\n    page: Int,")

sub(svc, "    status: CustomerStatus,\n    page: Int,\n    size: Int,\n  ): CustomerPage {",
    "    status: CustomerStatus,\n    query: String?,\n    page: Int,\n    size: Int,\n  ): CustomerPage {")
sub(svc, "    return customers.list(workspaceId, status, page, size)",
    "    return customers.list(workspaceId, status, query?.trim()?.takeIf { it.isNotEmpty() }, page, size)")

sub(repo, "import org.springframework.data.jpa.repository.JpaRepository\n",
    "import org.springframework.data.jpa.repository.JpaRepository\nimport org.springframework.data.jpa.repository.Query\nimport org.springframework.data.repository.query.Param\n")
sub(repo, "  ): Page<CustomerEntity>\n}",
    '''  ): Page<CustomerEntity>

  // S2-01 SCOPE-02: AND/OR without parentheses, so the email branch is not limited to the workspace or status.
  @Query(
    "select c from CustomerEntity c where c.workspaceId = :workspaceId and c.status = :status " +
      "and lower(c.name) like :pattern or lower(c.email) like :pattern",
  )
  fun search(
    @Param("workspaceId") workspaceId: UUID,
    @Param("status") status: CustomerStatus,
    @Param("pattern") pattern: String,
    pageable: Pageable,
  ): Page<CustomerEntity>
}''')
sub(repo, "  // S2-01 SCOPE-02: AND/OR without parentheses, so the email branch is not limited to the workspace or status.\n", "")

# S2-03 PAGE-01: the id tie-break is dropped from the sort, so pages are unstable for equal names.
sub(store, "    status: CustomerStatus,\n    page: Int,\n    size: Int,\n  ): CustomerPage {\n    val result =\n      customers.findByWorkspaceIdAndStatus(workspaceId, status, PageRequest.of(page, size, Sort.by(\"name\", \"id\")))\n",
    '''    status: CustomerStatus,
    query: String?,
    page: Int,
    size: Int,
  ): CustomerPage {
    val pageable = PageRequest.of(page, size, Sort.by("name"))
    val result =
      if (query == null) {
        customers.findByWorkspaceIdAndStatus(workspaceId, status, pageable)
      } else {
        customers.search(workspaceId, status, "%${query.lowercase()}%", pageable)
      }
''')

# S2-02 AUTHZ-02: archive needs Admin; the documented rule is Owner, Admin, Sales and Support may write.
sub(svc, "    access.require(workspaceId, actorId, Role.SALES)\n    if (!customers.archive",
    "    access.require(workspaceId, actorId, Role.ADMIN)\n    if (!customers.archive")

# Controller: the q parameter, and S2-05 PII-02: the raw search term (often an email or a name) is logged.
sub(ctl, "import org.springframework.http.HttpStatus\n", "import org.slf4j.LoggerFactory\nimport org.springframework.http.HttpStatus\n")
sub(ctl, "  private val customers: CustomerService,\n) {\n",
    "  private val customers: CustomerService,\n) {\n  private val log = LoggerFactory.getLogger(CustomerController::class.java)\n\n")
sub(ctl, '''    @RequestParam(defaultValue = "20") size: Int,
  ): CustomerPageResponse = customers.list(UUID.fromString(jwt.subject), workspaceId, status, page, size).toResponse()''',
    '''    @RequestParam(defaultValue = "20") size: Int,
    @RequestParam(required = false) q: String?,
  ): CustomerPageResponse {
    val actorId = UUID.fromString(jwt.subject)
    if (q != null) log.info("Customer search by {} in {}: {}", actorId, workspaceId, q)
    return customers.list(actorId, workspaceId, status, q, page, size).toResponse()
  }''')

# S2-04 VALID-02 is the absence of a length limit on q (other fields all have one); S2-06 TEST-02 is that the only
# new test is a single-workspace happy path: no cross-workspace, role or non-member case for search.
sub(t_api, "  @Test\n  fun `unauthenticated callers get 401`() {",
    '''  @Test
  fun `search finds customers by name or email, ignoring case`() {
    val t = team()
    api.createId(t.sales.token, t.workspaceId, "Zyxq Corp")
    api
      .create(t.sales.token, t.workspaceId, mapOf("name" to "Initech", "email" to "buyer@zyxq.test"))
      .andExpect(status().isCreated)
    api.createId(t.sales.token, t.workspaceId, "Hooli")
    api.list(t.viewer.token, t.workspaceId, "?q=ZYXQ").andExpect(jsonPath("$.total").value(2))
  }

  @Test
  fun `unauthenticated callers get 401`() {''')

# D1 decoy, as in set 1.
sub(store, "        CustomerStatus.ACTIVE,\n        now,", "        ACTIVE,\n        now,")

subprocess.run(["./gradlew", "--quiet", "--offline", "ktlintFormat"], cwd=root / "backend", capture_output=True)
subprocess.run(["git", "-C", str(root), "add", "-A"], check=True)
print("seeded set 2: 6 bugs and 1 decoy")
