package com.crmplatform.workspace.domain

/**
 * Workspace roles. Order: Owner > Admin > Sales = Support > Viewer. Sales and Support are peers,
 * so each satisfies the other's minimum.
 */
enum class Role(
  private val rank: Int,
) {
  OWNER(RANK_OWNER),
  ADMIN(RANK_ADMIN),
  SALES(RANK_STAFF),
  SUPPORT(RANK_STAFF),
  VIEWER(RANK_VIEWER),
  ;

  fun satisfies(minimum: Role): Boolean = rank >= minimum.rank
}

private const val RANK_OWNER = 4
private const val RANK_ADMIN = 3
private const val RANK_STAFF = 2
private const val RANK_VIEWER = 1
