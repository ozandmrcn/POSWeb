/*
 * Floor part of the mock backend: transfers, linked tables, unlinking and the
 * table activity log (backend Phase 18, docs/API-CONVENTIONS.md there), table
 * areas and the permissions of `/v1/auth/me` (backend Phase 19).
 *
 * Every spec signs in as `floor.<role>.<key>@demo.cafe` and gets a private
 * business with four tables and no area, so parallel projects never share a
 * floor. Roles: owner, cashier, waiter, areas (a cashier who was given every
 * area permission) and nolink (a waiter whose TABLES_LINK was taken away after
 * `/v1/auth/me` was loaded, so the menu still offers it and the server refuses).
 * Bills live in the shared bill map, because the
 * ordinary item and payment routes keep working on them.
 */
const PASSWORD = "Demo!2345";
const TABLE_NAMES = ["Table 1", "Table 2", "Table 20", "Terrace corner 4"];
const EMAIL =
  /^floor\.(owner|cashier|waiter|areas|nolink|manager)\.([\w-]+)@demo\.cafe$/;

const AREA_PERMISSIONS = [
  "TABLE_AREAS_CREATE",
  "TABLE_AREAS_UPDATE",
  "TABLE_AREAS_DELETE",
  "TABLE_AREAS_REORDER",
  "TABLE_AREAS_ASSIGN",
];
const WAITER_PERMISSIONS = [
  "TABLES_READ",
  "TABLES_LINK",
  "CATALOG_READ",
  "QR_MENUS_READ",
  "BILLS_READ",
  "BILLS_OPEN",
  "BILLS_ADD_ITEMS",
  "BILLS_REMOVE_ITEMS",
  "BILLS_SEND_KITCHEN",
  "RECEIPTS_READ",
  "TABLE_REQUESTS_READ",
  "TABLE_REQUESTS_CREATE",
];
const CASHIER_PERMISSIONS = [
  ...WAITER_PERMISSIONS,
  "TABLES_WRITE",
  "CATALOG_WRITE",
  "STOCK_READ",
  "STOCK_ADJUST",
  "QR_MENUS_WRITE",
  "BILLS_MOVE",
  "BILLS_MERGE",
  "BILLS_DISCOUNT",
  "BILLS_PAYMENT",
  "BILLS_VOID_PAYMENT",
  "BILLS_CLOSE",
  "BILLS_CANCEL",
  "RECEIPTS_CREATE",
  "RECEIPTS_REPRINT",
  "FISCAL_READ",
  "FISCAL_WRITE",
  "INVOICES_READ",
  "INVOICES_WRITE",
  "TABLE_REQUESTS_HANDLE",
  "TABLE_ACTIVITY_READ",
  "REPORTS_READ",
  "ORDERS_READ",
  "ORDERS_UPDATE",
];
export const ROLE_PERMISSIONS = {
  OWNER: [...CASHIER_PERMISSIONS, ...AREA_PERMISSIONS],
  CASHIER: CASHIER_PERMISSIONS,
  MANAGER: [...CASHIER_PERMISSIONS, "TABLES_WRITE", "TABLES_REORDER"],
  WAITER: WAITER_PERMISSIONS,
};

/** `permissions` of `/v1/auth/me`; empty without an active business. */
export const permissionsOf = (user) => {
  if (Array.isArray(user.customPermissions)) {
    return [...user.customPermissions, ...(user.extraPermissions ?? [])];
  }
  return [
    ...(ROLE_PERMISSIONS[user.userRole] ?? []),
    ...(user.extraPermissions ?? []),
  ];
};

const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);

/** Bill amounts from its lines and active payments, as the backend would. */
function priced(bill) {
  const totalKurus = sum(bill.items, "lineTotalKurus");
  const paidTotalKurus = sum(
    bill.payments.filter((payment) => !payment.voidedAt),
    "amountKurus",
  );
  return {
    ...bill,
    subtotalKurus: totalKurus,
    totalKurus,
    paidTotalKurus,
    remainingTotalKurus: Math.max(totalKurus - paidTotalKurus, 0),
  };
}

export function createFloor({
  users,
  bills,
  requireAuth,
  readJson,
  sendJson,
  sendError,
  broadcast,
}) {
  /** businessId -> { tables, groups, activity } */
  const floors = new Map();
  const logs = new Map();
  const replays = new Map();
  let sequence = 0;
  const nextId = (prefix) => `${prefix}-floor-${(sequence += 1)}`;

  function ensureUser(email) {
    const match = EMAIL.exec(email);
    if (!match || users.has(email)) return;
    const [, role, key] = match;
    const businessId = `business-floor-${key}`;
    users.set(email, {
      id: `user-floor-${role}-${key}`,
      name: role === "owner" ? "Floor Owner" : "Floor Staff",
      email,
      password: PASSWORD,
      userRole:
        { nolink: "WAITER", areas: "CASHIER" }[role] ?? role.toUpperCase(),
      extraPermissions: role === "areas" ? AREA_PERMISSIONS : [],
      canLink: role !== "nolink",
      businessId,
      businessName: "Floor Cafe",
      businessStatus: "ACTIVE",
    });
    if (floors.has(businessId)) return;
    floors.set(businessId, {
      groups: [],
      activity: [],
      areas: [],
      tables: TABLE_NAMES.map((name, index) => ({
        id: `${key}-t${index + 1}`,
        name,
        seats: 4,
        isActive: true,
        areaId: null,
        sortOrder: index,
        createdAt: "2026-01-01T09:00:00.000Z",
        updatedAt: "2026-01-01T09:00:00.000Z",
      })),
    });
  }

  const groupOf = (floor, tableId) =>
    floor.groups.find((group) => group.tableIds.includes(tableId)) ?? null;
  const openBills = (businessId) =>
    [...bills.values()].filter(
      (bill) => bill.businessId === businessId && bill.status === "OPEN",
    );
  const billOn = (businessId, tableId) =>
    openBills(businessId).find((bill) => bill.tableIds.includes(tableId));
  const nameOf = (floor, tableId) =>
    floor.tables.find((table) => table.id === tableId)?.name ?? null;
  const areaNameOf = (floor, tableId) => {
    const table = floor.tables.find((item) => item.id === tableId);
    return floor.areas.find((area) => area.id === table?.areaId)?.name ?? null;
  };
  /** Snapshots of a log entry: both names as they are at this moment. */
  const loggedTables = (floor, tableIds) =>
    tableIds.map((tableId) => ({
      tableId,
      tableName: nameOf(floor, tableId),
      areaName: areaNameOf(floor, tableId),
    }));

  function save(bill) {
    bills.set(bill.id, bill);
    if (floors.has(bill.businessId))
      broadcast(bill.businessId, "bill.updated", {
        bill,
        previousTableId: null,
      });
    return bill;
  }

  function record(user, action, { billId, tableIds, details, billIds }) {
    const entry = {
      id: nextId("activity"),
      action,
      actorUserId: user.id,
      actorUserName: user.name,
      details,
      createdAt: new Date().toISOString(),
    };
    floors.get(user.businessId).activity.unshift({
      ...entry,
      billId,
      groupId: details.groupId ?? null,
      tableIds,
    });
    const billAction = action === "BILL_TRANSFERRED" ? "BILL_MERGED" : action;
    for (const id of billIds)
      logs.set(id, [
        ...(logs.get(id) ?? []),
        { ...entry, id: nextId("log"), billId: id, action: billAction },
      ]);
  }

  /** Moves a bill's lines and payments into `target` and closes the source. */
  function combine(source, target) {
    const next = save(
      priced({
        ...target,
        items: [...target.items, ...source.items],
        payments: [...target.payments, ...source.payments],
        version: target.version + 1,
      }),
    );
    save({
      ...priced({ ...source, items: [], payments: [] }),
      status: "CLOSED",
      closedAt: new Date().toISOString(),
      version: source.version + 1,
    });
    return next;
  }

  function tableDto(floor, businessId, table) {
    const group = groupOf(floor, table.id);
    return {
      ...table,
      openBillId: billOn(businessId, table.id)?.id ?? null,
      group: group && {
        id: group.id,
        version: group.version,
        tableIds: group.tableIds,
      },
    };
  }

  function dissolve(businessId, group, billId) {
    const floor = floors.get(businessId);
    floor.groups = floor.groups.filter((item) => item !== group);
    broadcast(businessId, "table-group.dissolved", {
      billId,
      tableIds: group.tableIds,
    });
  }

  function link(request, response, user, body) {
    const { businessId } = user;
    const floor = floors.get(businessId);
    const requested = [...new Set([body.tableId, ...body.tableIds])];
    const joined = new Set(requested.map((id) => groupOf(floor, id)));
    joined.delete(null);
    const tableIds = [
      ...new Set([
        ...requested,
        ...[...joined].flatMap((group) => group.tableIds),
      ]),
    ];
    const involved = openBills(businessId).filter((bill) =>
      bill.tableIds.some((id) => tableIds.includes(id)),
    );
    const seen = new Map(
      (body.billVersions ?? []).map((ref) => [ref.billId, ref.version]),
    );
    if (
      seen.size !== involved.length ||
      involved.some((bill) => seen.get(bill.id) !== bill.version)
    )
      return sendError(response, 409, "VERSION_CONFLICT", "The bills changed.");

    let shared =
      involved.find((bill) => bill.tableIds.includes(body.tableId)) ??
      involved[0] ??
      null;
    // Rows from before the link remember their table; shared rows do not.
    const stamp = (bill) =>
      bill.tableIds.length > 1
        ? bill
        : {
            ...bill,
            items: bill.items.map((item) => ({
              ...item,
              homeTableId: bill.tableId,
            })),
            payments: bill.payments.map((payment) => ({
              ...payment,
              homeTableId: bill.tableId,
            })),
          };
    if (shared) {
      const others = involved.filter((bill) => bill.id !== shared.id);
      shared = stamp(shared);
      for (const bill of others) shared = combine(stamp(bill), shared);
      shared = save({
        ...shared,
        tableId: body.tableId,
        tableIds,
        version: shared.version + 1,
      });
    }
    floor.groups = floor.groups.filter((group) => !joined.has(group));
    const group = {
      id: nextId("group"),
      version: 1,
      tableIds,
      createdByUserId: user.id,
      createdByUserName: user.name,
      createdAt: new Date().toISOString(),
    };
    floor.groups.push(group);
    record(user, "TABLES_LINKED", {
      billId: shared?.id ?? null,
      billIds: shared ? [shared.id] : [],
      tableIds,
      details: {
        groupId: group.id,
        anchorTableId: body.tableId,
        tables: loggedTables(floor, tableIds),
      },
    });
    broadcast(businessId, "table-group.updated", { group, bill: shared });
    const answer = { group, bill: shared };
    replays.set(request.headers["idempotency-key"], [201, answer]);
    return sendJson(response, 201, answer);
  }

  /** What every member would have after unlinking and keeping `keepTableId`. */
  function split(businessId, group, keepTableId) {
    const bill = billOn(businessId, group.tableIds[0]) ?? null;
    const goesHome = (row) =>
      row.homeTableId && row.homeTableId !== keepTableId;
    const parts = [
      keepTableId,
      ...group.tableIds.filter((id) => id !== keepTableId),
    ].map((tableId) => {
      const own = (row) =>
        tableId === keepTableId ? !goesHome(row) : row.homeTableId === tableId;
      const items = (bill?.items ?? []).filter(own);
      const payments = (bill?.payments ?? []).filter(own);
      const totalKurus = sum(items, "lineTotalKurus");
      const paidTotalKurus = sum(payments, "amountKurus");
      const empty = items.length === 0 && payments.length === 0;
      return {
        items,
        payments,
        refused: paidTotalKurus > totalKurus,
        dto: {
          tableId,
          outcome: !bill
            ? "FREE"
            : tableId === keepTableId
              ? empty
                ? "CLOSES_BILL"
                : "KEEPS_BILL"
              : empty
                ? "FREE"
                : "NEW_BILL",
          totalKurus,
          paidTotalKurus,
          remainingTotalKurus: Math.max(totalKurus - paidTotalKurus, 0),
        },
      };
    });
    return { bill, parts };
  }

  function unlink(request, response, user, group, keepTableId) {
    const { businessId } = user;
    const sent = Number((request.headers["if-match"] ?? "").replace(/\D/g, ""));
    if (sent !== group.version)
      return sendError(response, 409, "VERSION_CONFLICT", "The group changed.");
    const { bill, parts } = split(businessId, group, keepTableId);
    const refused = parts.filter((part) => part.refused);
    if (refused.length > 0)
      return sendJson(response, 409, {
        error: {
          code: "UNLINK_PAYMENT_EXCEEDS_BILL",
          message: "A resulting bill would be paid above its total.",
          details: { tableIds: refused.map((part) => part.dto.tableId) },
        },
      });
    dissolve(businessId, group, bill?.id ?? null);
    const results = [];
    if (bill)
      for (const { items, payments, dto } of parts) {
        if (dto.outcome === "FREE") continue;
        const keeps = dto.tableId === keepTableId;
        const home = (row) => ({ ...row, homeTableId: null });
        results.push(
          save({
            ...priced({
              ...bill,
              items: items.map(home),
              payments: payments.map(home),
            }),
            ...(keeps ? {} : { id: nextId("bill") }),
            tableId: dto.tableId,
            tableIds: [dto.tableId],
            version: keeps ? bill.version + 1 : 1,
            ...(dto.outcome === "CLOSES_BILL"
              ? { status: "CLOSED", closedAt: new Date().toISOString() }
              : {}),
          }),
        );
      }
    record(user, "TABLES_UNLINKED", {
      billId: bill?.id ?? null,
      billIds: results.map((item) => item.id),
      tableIds: group.tableIds,
      details: {
        reason: "UNLINKED",
        groupId: group.id,
        keepTableId,
        tables: loggedTables(floors.get(businessId), group.tableIds),
      },
    });
    const answer = {
      groupId: group.id,
      tableIds: group.tableIds,
      bills: results,
    };
    replays.set(request.headers["idempotency-key"], [200, answer]);
    return sendJson(response, 200, answer);
  }

  /** Table areas: list, create, order, assign, rename and delete. */
  async function areas(request, response, path, user, floor) {
    const list = () =>
      sendJson(response, 200, {
        data: floor.areas.map((area, sortOrder) => ({ ...area, sortOrder })),
        meta: { nextCursor: null, hasMore: false },
      });
    if (request.method === "GET") return list();

    const target = path.split("/")[3] ?? null;
    const needed = {
      "POST ": "TABLE_AREAS_CREATE",
      "PUT order": "TABLE_AREAS_REORDER",
      "POST assign": "TABLE_AREAS_ASSIGN",
    }[`${request.method} ${target ?? ""}`];
    const permission =
      needed ??
      (request.method === "DELETE"
        ? "TABLE_AREAS_DELETE"
        : "TABLE_AREAS_UPDATE");
    if (!permissionsOf(user).includes(permission))
      return sendError(response, 403, "FORBIDDEN", "Not allowed.");
    const notFound = () =>
      sendError(response, 404, "NOT_FOUND", "Area or table not found.");
    const body = request.method === "DELETE" ? {} : await readJson(request);
    const known = (id) => floor.areas.find((area) => area.id === id);

    if (permission === "TABLE_AREAS_CREATE") {
      const now = new Date().toISOString();
      const area = {
        id: nextId("area"),
        name: body.name.trim(),
        createdAt: now,
        updatedAt: now,
      };
      floor.areas.push(area);
      return sendJson(response, 201, {
        ...area,
        sortOrder: floor.areas.length - 1,
      });
    }
    if (permission === "TABLE_AREAS_REORDER") {
      const { areaIds } = body;
      if (areaIds.length !== floor.areas.length || !areaIds.every(known))
        return sendError(response, 409, "CONFLICT", "The areas changed.");
      floor.areas = areaIds.map(known);
      return list();
    }
    if (permission === "TABLE_AREAS_ASSIGN") {
      const rows = floor.tables.filter((table) =>
        body.tableIds.includes(table.id),
      );
      if (
        rows.length !== body.tableIds.length ||
        (body.areaId !== null && !known(body.areaId))
      )
        return notFound();
      for (const table of rows) table.areaId = body.areaId;
      return sendJson(response, 200, {
        data: rows.map((table) => tableDto(floor, user.businessId, table)),
      });
    }
    const area = known(target);
    if (!area) return notFound();
    if (permission === "TABLE_AREAS_UPDATE") {
      area.name = body.name.trim();
      return sendJson(response, 200, {
        ...area,
        sortOrder: floor.areas.indexOf(area),
      });
    }
    // The tables and their bills stay; they only lose the area.
    floor.areas = floor.areas.filter((item) => item !== area);
    for (const table of floor.tables)
      if (table.areaId === area.id) table.areaId = null;
    response.writeHead(204);
    return response.end();
  }

  /** Answers the routes of a floor business; false leaves them to the caller. */
  async function handle(request, response, path, url) {
    const isGroupRoute = path.startsWith("/v1/table-groups");
    const isActivity = path === "/v1/table-activity";
    const isAreaRoute = path.startsWith("/v1/table-areas");
    const tableMatch = /^\/v1\/tables(?:\/([^/]+))?$/.exec(path);
    // Reordering sends every table id once; anything else is a 409 and changes
    // nothing, like the backend. Applies to floor businesses (the shared cafe
    // has no floor record and falls through to the main mock).
    if (path === "/v1/tables/order" && request.method === "PUT") {
      const token = request.headers.authorization;
      if (!token) return false;
      const auth = requireAuth(request, response);
      if (!auth) return true;
      const floor = floors.get(auth.user.businessId);
      if (!floor) {
        sendError(response, 403, "FORBIDDEN", "Not allowed.");
        return true;
      }
      const body = await readJson(request);
      const ids = Array.isArray(body.tableIds) ? body.tableIds : [];
      const known = new Set(floor.tables.map((table) => table.id));
      const valid =
        ids.length === floor.tables.length &&
        new Set(ids).size === ids.length &&
        ids.every((id) => known.has(id));
      if (!valid) {
        sendError(response, 409, "CONFLICT", "The table order changed.");
        return true;
      }
      ids.forEach((id, index) => {
        const table = floor.tables.find((item) => item.id === id);
        if (table) table.sortOrder = index;
      });
      broadcast(auth.user.businessId, "tables.reordered", { tableIds: ids });
      sendJson(response, 200, {
        data: [...floor.tables]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((table) => tableDto(floor, auth.user.businessId, table)),
      });
      return true;
    }
    const isBillList = path === "/v1/bills" && request.method === "GET";
    const billWrite = /^\/v1\/bills\/([^/]+)\/(merge|move)$/.exec(path);
    if (
      !isGroupRoute &&
      !isActivity &&
      !isAreaRoute &&
      !isBillList &&
      !billWrite &&
      !(tableMatch && request.method === "GET")
    )
      return false;
    const token = request.headers.authorization;
    if (!token) return false;
    const auth = requireAuth(request, response);
    if (!auth) return true;
    const { user } = auth;
    const floor = floors.get(user.businessId);
    if (!floor) {
      // The shared cafe has no areas and no activity.
      if (!isActivity && !isAreaRoute) return false;
      sendJson(response, 200, {
        data: [],
        meta: { nextCursor: null, hasMore: false },
      });
      return true;
    }
    const list = (data) =>
      sendJson(response, 200, {
        data,
        meta: { nextCursor: null, hasMore: false },
      });

    if (isAreaRoute) {
      await areas(request, response, path, user, floor);
      return true;
    }

    if (tableMatch) {
      const rows = [...floor.tables]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((table) => tableDto(floor, user.businessId, table));
      if (!tableMatch[1]) list(rows);
      else {
        const row = rows.find((table) => table.id === tableMatch[1]);
        if (row) sendJson(response, 200, row);
        else sendError(response, 404, "NOT_FOUND", "Table not found.");
      }
      return true;
    }

    if (isBillList) {
      const status = url.searchParams.get("status");
      const tableId = url.searchParams.get("tableId");
      list(
        [...bills.values()].filter(
          (bill) =>
            bill.businessId === user.businessId &&
            (!status || bill.status === status) &&
            (!tableId || bill.tableIds.includes(tableId)),
        ),
      );
      return true;
    }

    if (isActivity) {
      if (user.userRole === "WAITER") {
        sendError(response, 403, "FORBIDDEN", "Not allowed.");
        return true;
      }
      const { searchParams } = url;
      const limit = Number(searchParams.get("limit") ?? 50);
      const start = Number(searchParams.get("cursor") ?? 0);
      const rows = floor.activity.filter(
        (entry) =>
          (!searchParams.get("tableId") ||
            entry.tableIds.includes(searchParams.get("tableId"))) &&
          (!searchParams.get("from") ||
            entry.createdAt >= searchParams.get("from")) &&
          (!searchParams.get("to") ||
            entry.createdAt <= searchParams.get("to")),
      );
      const hasMore = rows.length > start + limit;
      sendJson(response, 200, {
        data: rows.slice(start, start + limit),
        meta: { nextCursor: hasMore ? String(start + limit) : null, hasMore },
      });
      return true;
    }

    if (billWrite) {
      const body = await readJson(request);
      const source = bills.get(billWrite[1]);
      const sent = Number(
        (request.headers["if-match"] ?? "").replace(/\D/g, ""),
      );
      if (user.userRole === "WAITER")
        sendError(response, 403, "FORBIDDEN", "Not allowed.");
      else if (source.tableIds.length > 1)
        sendError(response, 409, "TABLES_LINKED", "Unlink the tables first.");
      else if (source.version !== sent || source.status !== "OPEN")
        sendError(response, 409, "VERSION_CONFLICT", "The bill changed.");
      else if (billWrite[2] === "merge") {
        const target = bills.get(body.targetBillId);
        if (target.status !== "OPEN" || target.version !== body.targetVersion) {
          sendError(response, 409, "VERSION_CONFLICT", "The target changed.");
          return true;
        }
        const next = combine(source, target);
        record(user, "BILL_TRANSFERRED", {
          billId: next.id,
          billIds: [source.id, next.id],
          tableIds: [source.tableId, target.tableId],
          details: {
            fromTableId: source.tableId,
            fromTableName: nameOf(floor, source.tableId),
            fromAreaName: areaNameOf(floor, source.tableId),
            toTableId: target.tableId,
            toTableName: nameOf(floor, target.tableId),
            toAreaName: areaNameOf(floor, target.tableId),
          },
        });
        sendJson(response, 200, next);
      } else if (groupOf(floor, body.tableId)) {
        sendError(response, 409, "TABLES_LINKED", "This table is linked.");
      } else {
        const next = save({
          ...source,
          tableId: body.tableId,
          tableIds: [body.tableId],
          version: source.version + 1,
        });
        record(user, "BILL_MOVED", {
          billId: next.id,
          billIds: [next.id],
          tableIds: [source.tableId, next.tableId],
          details: {
            fromTableId: source.tableId,
            fromTableName: nameOf(floor, source.tableId),
            fromAreaName: areaNameOf(floor, source.tableId),
            toTableId: next.tableId,
            toTableName: nameOf(floor, next.tableId),
            toAreaName: areaNameOf(floor, next.tableId),
          },
        });
        sendJson(response, 200, next);
      }
      return true;
    }

    // Table groups. A repeated idempotency key answers the first result.
    if (!user.canLink) {
      sendError(response, 403, "FORBIDDEN", "Not allowed.");
      return true;
    }
    const replay = replays.get(request.headers["idempotency-key"]);
    if (replay) {
      sendJson(response, ...replay);
      return true;
    }
    if (path === "/v1/table-groups") {
      link(request, response, user, await readJson(request));
      return true;
    }
    const [, , , groupId, action] = path.split("/");
    const group = floor.groups.find((item) => item.id === groupId);
    if (!group) {
      sendError(response, 404, "NOT_FOUND", "No active group.");
      return true;
    }
    if (action === "unlink-preview") {
      const keepTableId = url.searchParams.get("keepTableId");
      const { parts } = split(user.businessId, group, keepTableId);
      const refusedTableIds = parts
        .filter((part) => part.refused)
        .map((part) => part.dto.tableId);
      sendJson(response, 200, {
        groupId,
        groupVersion: group.version,
        keepTableId,
        allowed: refusedTableIds.length === 0,
        refusedTableIds,
        tables: parts.map((part) => part.dto),
      });
      return true;
    }
    const body = await readJson(request);
    unlink(request, response, user, group, body.keepTableId);
    return true;
  }

  return {
    ensureUser,
    handle,
    save,
    /** Bills of the private floors stay out of the shared business. */
    owns: (bill) => floors.has(bill.businessId),
    logs: (billId) => logs.get(billId) ?? [],
    /** Fields of a new bill: a linked table opens the bill for its group. */
    openOn(user, tableId) {
      const floor = floors.get(user.businessId);
      if (!floor) return {};
      // A counter or takeaway sale belongs to the cafe but to no table.
      if (!tableId) return { businessId: user.businessId, tableIds: [] };
      const tableIds = groupOf(floor, tableId)?.tableIds ?? [tableId];
      return {
        businessId: user.businessId,
        tableId: tableIds[0],
        tableIds,
        occupied: Boolean(billOn(user.businessId, tableId)),
      };
    },
    /** A closed or cancelled shared bill ends its group. */
    ended(bill) {
      const floor = floors.get(bill.businessId);
      const group = floor && groupOf(floor, bill.tableId);
      if (group) dissolve(bill.businessId, group, bill.id);
    },
  };
}
