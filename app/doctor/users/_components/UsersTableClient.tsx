"use client";

import { ReactNode, useMemo, useState } from "react";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import { IoSearch } from "react-icons/io5";

export type StaffUserTableRow = {
  user_id: string;
  user_display_id: string;
  staff_display_id: string;
  full_name: string;
  email: string;
  role: "doctor" | "receptionist";
  is_active: boolean;
  is_admin_doctor: boolean;
  created_at: string;
};

type SortKey =
  | "userId"
  | "staffId"
  | "name"
  | "email"
  | "role"
  | "status"
  | "admin"
  | "created";
type SortDirection = "asc" | "desc";

const PAGE_SIZE = 10;

const getSortIcon = (
  column: SortKey,
  sortKey: SortKey,
  sortDirection: SortDirection,
) => {
  if (sortKey !== column) {
    return <FaSort className="text-gray-400" />;
  }
  if (sortDirection === "asc") {
    return <FaSortUp className="text-gray-700" />;
  }
  return <FaSortDown className="text-gray-700" />;
};

const formatCreatedDate = (value: string) => {
  const date = new Date(value);
  if (isNaN(date.getTime())) return "N/A";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export default function UsersTableClient({
  users,
  toolbarAction,
}: {
  users: StaffUserTableRow[];
  toolbarAction?: ReactNode;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<
    "all" | "doctor" | "receptionist"
  >("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [adminFilter, setAdminFilter] = useState<"all" | "admin" | "non_admin">(
    "all",
  );
  const [sortKey, setSortKey] = useState<SortKey>("created");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [currentPage, setCurrentPage] = useState(1);

  const filteredUsers = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();

    return users.filter((user) => {
      if (roleFilter !== "all" && user.role !== roleFilter) return false;

      if (statusFilter === "active" && !user.is_active) return false;
      if (statusFilter === "inactive" && user.is_active) return false;

      if (adminFilter === "admin" && !user.is_admin_doctor) return false;
      if (adminFilter === "non_admin" && user.is_admin_doctor) return false;

      if (!keyword) return true;

      return [
        user.user_display_id,
        user.staff_display_id,
        user.full_name,
        user.email,
        user.role,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword));
    });
  }, [users, searchQuery, roleFilter, statusFilter, adminFilter]);

  const sortedUsers = useMemo(() => {
    const list = [...filteredUsers];
    list.sort((a, b) => {
      const multiplier = sortDirection === "asc" ? 1 : -1;

      const valueA = (() => {
        switch (sortKey) {
          case "userId":
            return a.user_display_id;
          case "staffId":
            return a.staff_display_id;
          case "name":
            return a.full_name;
          case "email":
            return a.email;
          case "role":
            return a.role;
          case "status":
            return a.is_active ? "active" : "inactive";
          case "admin":
            return a.is_admin_doctor ? 1 : 0;
          case "created":
          default:
            return new Date(a.created_at).getTime() || 0;
        }
      })();

      const valueB = (() => {
        switch (sortKey) {
          case "userId":
            return b.user_display_id;
          case "staffId":
            return b.staff_display_id;
          case "name":
            return b.full_name;
          case "email":
            return b.email;
          case "role":
            return b.role;
          case "status":
            return b.is_active ? "active" : "inactive";
          case "admin":
            return b.is_admin_doctor ? 1 : 0;
          case "created":
          default:
            return new Date(b.created_at).getTime() || 0;
        }
      })();

      if (typeof valueA === "number" && typeof valueB === "number") {
        return (valueA - valueB) * multiplier;
      }

      return String(valueA).localeCompare(String(valueB)) * multiplier;
    });
    return list;
  }, [filteredUsers, sortDirection, sortKey]);

  const totalPages = Math.max(1, Math.ceil(sortedUsers.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedUsers = sortedUsers.slice(
    (safeCurrentPage - 1) * PAGE_SIZE,
    safeCurrentPage * PAGE_SIZE,
  );

  const toggleSort = (column: SortKey) => {
    setCurrentPage(1);
    if (sortKey === column) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(column);
    setSortDirection("asc");
  };

  const resetToFirstPage = () => setCurrentPage(1);

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-gray-300 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-[280px]">
            <IoSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                resetToFirstPage();
              }}
              placeholder="Search IDs, name, email"
              className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-gray-700 outline-none focus:border-gray-500"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(
                event.target.value as "all" | "doctor" | "receptionist",
              );
              resetToFirstPage();
            }}
            className="h-10 w-full sm:w-[170px] rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 outline-none focus:border-gray-500"
          >
            <option value="all">All roles</option>
            <option value="doctor">Doctor</option>
            <option value="receptionist">Receptionist</option>
          </select>

          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(
                event.target.value as "all" | "active" | "inactive",
              );
              resetToFirstPage();
            }}
            className="h-10 w-full sm:w-[170px] rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 outline-none focus:border-gray-500"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <select
            value={adminFilter}
            onChange={(event) => {
              setAdminFilter(
                event.target.value as "all" | "admin" | "non_admin",
              );
              resetToFirstPage();
            }}
            className="h-10 w-full sm:w-[190px] rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 outline-none focus:border-gray-500"
          >
            <option value="all">All admin states</option>
            <option value="admin">Admin doctor</option>
            <option value="non_admin">Non-admin</option>
          </select>

          {toolbarAction ? (
            <div className="ml-auto">{toolbarAction}</div>
          ) : null}
        </div>
      </div>

      <div className="rounded-lg border border-gray-300 bg-white overflow-hidden shadow-sm">
        <table className="w-full table-fixed">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-300">
              <th className="w-[11%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort("userId")}
                  className="mx-auto inline-flex items-center gap-1"
                >
                  User ID
                  {getSortIcon("userId", sortKey, sortDirection)}
                </button>
              </th>
              <th className="w-[11%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort("staffId")}
                  className="mx-auto inline-flex items-center gap-1"
                >
                  Staff ID
                  {getSortIcon("staffId", sortKey, sortDirection)}
                </button>
              </th>
              <th className="w-[18%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort("name")}
                  className="mx-auto inline-flex items-center gap-1"
                >
                  Name
                  {getSortIcon("name", sortKey, sortDirection)}
                </button>
              </th>
              <th className="w-[18%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort("email")}
                  className="mx-auto inline-flex items-center gap-1"
                >
                  Email
                  {getSortIcon("email", sortKey, sortDirection)}
                </button>
              </th>
              <th className="w-[10%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort("role")}
                  className="mx-auto inline-flex items-center gap-1"
                >
                  Role
                  {getSortIcon("role", sortKey, sortDirection)}
                </button>
              </th>
              <th className="w-[10%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort("status")}
                  className="mx-auto inline-flex items-center gap-1"
                >
                  Status
                  {getSortIcon("status", sortKey, sortDirection)}
                </button>
              </th>
              <th className="w-[10%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort("admin")}
                  className="mx-auto inline-flex items-center gap-1"
                >
                  Admin
                  {getSortIcon("admin", sortKey, sortDirection)}
                </button>
              </th>
              <th className="w-[12%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort("created")}
                  className="mx-auto inline-flex items-center gap-1"
                >
                  Created
                  {getSortIcon("created", sortKey, sortDirection)}
                </button>
              </th>
            </tr>
          </thead>

          <tbody>
            {paginatedUsers.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-6 text-center text-sm text-gray-500"
                >
                  No users found for current filters.
                </td>
              </tr>
            ) : (
              paginatedUsers.map((user) => (
                <tr
                  key={user.user_id}
                  className="border-b border-gray-300 hover:bg-gray-50 transition-colors"
                >
                  <td className="px-3 py-3 text-center">
                    <span className="rounded px-1 py-0.5 font-semibold text-slate-700 text-xs">
                      {user.user_display_id}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="rounded px-1 py-0.5 font-semibold text-slate-700 text-xs">
                      {user.staff_display_id}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-sm text-gray-700 text-center truncate">
                    {user.full_name}
                  </td>
                  <td className="px-3 py-3 text-sm text-gray-700 text-center truncate">
                    {user.email}
                  </td>
                  <td className="px-3 py-3 text-sm text-gray-700 text-center capitalize">
                    {user.role}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${
                        user.is_active
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : "bg-gray-50 text-gray-700 border-gray-200"
                      }`}
                    >
                      {user.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-center">
                    {user.is_admin_doctor ? (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border bg-amber-50 text-amber-700 border-amber-200">
                        Admin
                      </span>
                    ) : (
                      <span className="text-sm text-gray-500">No</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-sm text-gray-700 text-center whitespace-nowrap">
                    {formatCreatedDate(user.created_at)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg border border-gray-300 bg-white p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-gray-600">
            Showing{" "}
            {paginatedUsers.length === 0
              ? 0
              : (safeCurrentPage - 1) * PAGE_SIZE + 1}
            -{Math.min(safeCurrentPage * PAGE_SIZE, sortedUsers.length)} of{" "}
            {sortedUsers.length} users
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage(1)}
              disabled={safeCurrentPage === 1}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              First
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={safeCurrentPage === 1}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Prev
            </button>
            <span className="text-xs text-slate-600 px-1">
              Page {safeCurrentPage} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() =>
                setCurrentPage((prev) => Math.min(totalPages, prev + 1))
              }
              disabled={safeCurrentPage === totalPages}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage(totalPages)}
              disabled={safeCurrentPage === totalPages}
              className="px-2 py-1.5 text-xs border border-slate-300 rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Last
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
