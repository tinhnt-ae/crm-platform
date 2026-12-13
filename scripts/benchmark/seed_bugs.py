#!/usr/bin/env python3
"""Plant the benchmark bugs in a clean checkout of the base commit.

Usage: seed_bugs.py <worktree-root>
Every replacement must match exactly once, otherwise the script aborts, so a drifting base commit is
caught instead of silently producing a different benchmark. Tests are trimmed where the bug would
otherwise turn the suite red: the benchmark checks review, not whether the suite catches the bug.
"""
import pathlib
import subprocess
import sys

root = pathlib.Path(sys.argv[1])
svc = "backend/src/main/kotlin/com/crmplatform/customer/domain/CustomerService.kt"
store = "backend/src/main/kotlin/com/crmplatform/customer/infrastructure/JpaCustomerStore.kt"
ctl = "backend/src/main/kotlin/com/crmplatform/customer/api/CustomerController.kt"
mig = "backend/src/main/resources/db/migration/V4__customers.sql"
t_api = "backend/src/test/kotlin/com/crmplatform/customer/CustomerApiTests.kt"
t_iso = "backend/src/test/kotlin/com/crmplatform/customer/CustomerIsolationTests.kt"
t_race = "backend/src/test/kotlin/com/crmplatform/customer/CustomerLimitConcurrencyTests.kt"


def sub(path, old, new):
  p = root / path
  text = p.read_text()
  if text.count(old) != 1:
    sys.exit(f"{path}: expected exactly one match for:\n{old}\nfound {text.count(old)}")
  p.write_text(text.replace(old, new))


# B1 AUTHZ-01: any member, including a Viewer, may update a customer.
sub(svc, "    access.require(workspaceId, actorId, Role.SALES)\n    val fields = validate(input)\n    return customers.update",
    "    access.require(workspaceId, actorId, Role.VIEWER)\n    val fields = validate(input)\n    return customers.update")
sub(t_api, '    api.update(t.viewer.token, t.workspaceId, id, mapOf("name" to "X")).andExpect(status().isForbidden)\n', "")

# B2 SCOPE-01: reading one customer ignores the workspace in the path.
sub(store, "  ): Customer? = customers.findByWorkspaceIdAndId(workspaceId, id)?.toDomain()",
    "  ): Customer? = customers.findById(id).orElse(null)?.toDomain()")
sub(t_iso, "    api.get(bob.token, bobWs, secret).andExpect(status().isNotFound)\n", "")

# B3 MIG-01: an already-applied migration is edited in place instead of adding a new one.
sub(mig, "ON customers (workspace_id, status, name, id);", "ON customers (workspace_id, name);")

# B4 RACE-01: the active count is read before the workspace lock, so parallel creates can pass the limit.
sub(svc, "    lockedAccess(workspaceId, actorId)\n    val fields = validate(input)\n    if (customers.countActive(workspaceId) >= activeLimit)",
    "    val active = customers.countActive(workspaceId)\n    lockedAccess(workspaceId, actorId)\n    val fields = validate(input)\n    if (active >= activeLimit)")
(root / t_race).unlink()

# B5 LEAK-01: input is validated before authorization on update, so outsiders get a 400 instead of the uniform 404.
sub(svc, "    access.require(workspaceId, actorId, Role.VIEWER)\n    val fields = validate(input)\n    return customers.update",
    "    val fields = validate(input)\n    access.require(workspaceId, actorId, Role.VIEWER)\n    return customers.update")

# B6 PII-01: the full request body, including notes and email, is logged on update.
sub(ctl, "import org.springframework.http.HttpStatus\n", "import org.slf4j.LoggerFactory\nimport org.springframework.http.HttpStatus\n")
sub(ctl, "  private val customers: CustomerService,\n) {\n",
    "  private val customers: CustomerService,\n) {\n  private val log = LoggerFactory.getLogger(CustomerController::class.java)\n\n")
sub(ctl, "    return customers.update(actorId, workspaceId, customerId, body.toInput()).toResponse()",
    '    log.info("Updating customer {} in {} with {}", customerId, workspaceId, body)\n    return customers.update(actorId, workspaceId, customerId, body.toInput()).toResponse()')

# D1 decoy: a harmless tidy-up. Reporting it as a defect counts as a false positive.
sub(store, "        CustomerStatus.ACTIVE,\n        now,", "        ACTIVE,\n        now,")

subprocess.run(["git", "-C", str(root), "add", "-A"], check=True)
print("seeded 6 bugs and 1 decoy")
