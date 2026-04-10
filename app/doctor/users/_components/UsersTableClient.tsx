"use client";

import { ReactNode, useEffect, useMemo, useState } from "react";
import { FaSort, FaSortDown, FaSortUp } from "react-icons/fa";
import { IoSearch } from "react-icons/io5";
import toast from "react-hot-toast";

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
type ModalMode = "details" | "edit";
type PendingAction =
  | { type: "toggleActive"; user: StaffUserTableRow }
  | { type: "toggleAdmin"; user: StaffUserTableRow }
  | null;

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
  const [localUsers, setLocalUsers] = useState<StaffUserTableRow[]>(users);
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
  const [selectedUser, setSelectedUser] = useState<StaffUserTableRow | null>(
    null,
  );
  const [modalMode, setModalMode] = useState<ModalMode | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isTogglingActive, setIsTogglingActive] = useState(false);
  const [isTogglingAdmin, setIsTogglingAdmin] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  useEffect(() => {
    setLocalUsers(users);
  }, [users]);

  const filteredUsers = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();

    return localUsers.filter((user) => {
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
  }, [localUsers, searchQuery, roleFilter, statusFilter, adminFilter]);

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

  const formatCreatedDateTime = (value: string) => {
    const date = new Date(value);
    if (isNaN(date.getTime())) return "N/A";
    return date.toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const splitName = (fullName: string) => {
    const normalized = fullName.trim();
    if (!normalized || normalized === "- -") {
      return { firstName: "", lastName: "" };
    }

    const parts = normalized.split(/\s+/).filter(Boolean);
    if (parts.length <= 1) {
      return { firstName: parts[0] || "", lastName: "" };
    }

    return {
      firstName: parts[0],
      lastName: parts.slice(1).join(" "),
    };
  };

  const hasEditChanges = useMemo(() => {
    if (!selectedUser || modalMode !== "edit") return false;

    const currentName = splitName(selectedUser.full_name);
    const nextFirstName = editFirstName.trim();
    const nextLastName = editLastName.trim();
    const nextEmail = editEmail.trim().toLowerCase();

    return (
      currentName.firstName !== nextFirstName ||
      currentName.lastName !== nextLastName ||
      selectedUser.email.trim().toLowerCase() !== nextEmail
    );
  }, [selectedUser, modalMode, editFirstName, editLastName, editEmail]);

  const prepareEditState = (user: StaffUserTableRow) => {
    const nameParts = splitName(user.full_name);
    setEditFirstName(nameParts.firstName);
    setEditLastName(nameParts.lastName);
    setEditEmail(user.email);
  };

  const openUserDetailsModal = (user: StaffUserTableRow) => {
    setSelectedUser(user);
    setModalMode("details");
  };

  const openUserEditModal = (user: StaffUserTableRow) => {
    setSelectedUser(user);
    prepareEditState(user);
    setModalMode("edit");
  };

  const closeModal = () => {
    setSelectedUser(null);
    setModalMode(null);
    setPendingAction(null);
  };

  const openAccountActionModal = (
    type: "toggleActive" | "toggleAdmin",
    userOverride?: StaffUserTableRow,
  ) => {
    const activeUser = userOverride ?? selectedUser;
    if (!activeUser) return;
    if (type === "toggleAdmin" && activeUser.role !== "doctor") return;
    setPendingAction({ type, user: activeUser });
  };

  const closeAccountActionModal = () => {
    setPendingAction(null);
  };

  const applyUserPatch = (
    userId: string,
    updates: Partial<StaffUserTableRow>,
  ): StaffUserTableRow | null => {
    let nextSelected: StaffUserTableRow | null = null;

    setLocalUsers((prev) =>
      prev.map((user) => {
        if (user.user_id !== userId) {
          return user;
        }

        const nextUser = { ...user, ...updates };
        nextSelected = nextUser;
        return nextUser;
      }),
    );

    return nextSelected;
  };

  const handleSaveInfo = async () => {
    if (!selectedUser) return;

    const firstName = editFirstName.trim();
    const lastName = editLastName.trim();
    const email = editEmail.trim().toLowerCase();

    if (!firstName || !lastName || !email) {
      toast.error("First name, last name, and email are required");
      return;
    }

    setIsSavingEdit(true);
    try {
      const response = await fetch(`/api/admin/users/${selectedUser.user_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload?.success) {
        toast.error(payload?.error || "Failed to update user information");
        return;
      }

      const patched = applyUserPatch(selectedUser.user_id, {
        full_name: `${firstName} ${lastName}`.trim(),
        email,
      });
      if (patched) {
        setSelectedUser(patched);
      }
      toast.success(payload?.message || "User information updated");
    } catch {
      toast.error("Unexpected error while updating user information");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleToggleActive = async (userOverride?: StaffUserTableRow) => {
    const activeUser = userOverride ?? selectedUser;
    if (!activeUser) return;

    const nextIsActive = !activeUser.is_active;

    setIsTogglingActive(true);
    try {
      const response = await fetch(`/api/admin/users/${activeUser.user_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isActive: nextIsActive,
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload?.success) {
        toast.error(payload?.error || "Failed to update account status");
        return;
      }

      const patched = applyUserPatch(activeUser.user_id, {
        is_active: nextIsActive,
      });
      if (patched) {
        if (selectedUser?.user_id === activeUser.user_id) {
          setSelectedUser(patched);
        }
      }
      toast.success(
        payload?.message ||
          (nextIsActive ? "Account enabled" : "Account disabled"),
      );
    } catch {
      toast.error("Unexpected error while updating account status");
    } finally {
      setIsTogglingActive(false);
    }
  };

  const handleToggleAdminDoctor = async (userOverride?: StaffUserTableRow) => {
    const activeUser = userOverride ?? selectedUser;
    if (!activeUser || activeUser.role !== "doctor") return;

    const nextIsAdmin = !activeUser.is_admin_doctor;
    setIsTogglingAdmin(true);
    try {
      const response = await fetch(`/api/admin/users/${activeUser.user_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isAdminDoctor: nextIsAdmin,
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload?.success) {
        toast.error(payload?.error || "Failed to update admin access");
        return;
      }

      const patched = applyUserPatch(activeUser.user_id, {
        is_admin_doctor: nextIsAdmin,
      });
      if (patched) {
        if (selectedUser?.user_id === activeUser.user_id) {
          setSelectedUser(patched);
        }
      }
      toast.success(
        payload?.message ||
          (nextIsAdmin
            ? "Doctor promoted to admin"
            : "Doctor admin access removed"),
      );
    } catch {
      toast.error("Unexpected error while updating admin access");
    } finally {
      setIsTogglingAdmin(false);
    }
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingAction) return;

    const { type, user } = pendingAction;
    if (type === "toggleActive") {
      await handleToggleActive(user);
    } else {
      await handleToggleAdminDoctor(user);
    }

    setPendingAction(null);
  };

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
              <th className="w-[10%] px-3 py-3 text-center text-sm font-semibold text-black whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {paginatedUsers.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="px-4 py-6 text-center text-sm text-gray-500"
                >
                  No users found for current filters.
                </td>
              </tr>
            ) : (
              paginatedUsers.map((user) => (
                <tr
                  key={user.user_id}
                  className="cursor-pointer border-b border-gray-300 transition-colors hover:bg-gray-50"
                  onClick={() => openUserDetailsModal(user)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      openUserDetailsModal(user);
                    }
                  }}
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
                  <td className="px-3 py-3 text-center">
                    <div className="flex flex-wrap items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          openUserEditModal(user);
                        }}
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Edit
                      </button>
                    </div>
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

      {selectedUser && modalMode ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          onClick={closeModal}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div
              className={`flex items-start justify-between border-b px-5 py-4 ${
                modalMode === "edit"
                  ? "border-blue-200 bg-gradient-to-r from-blue-50 via-white to-white"
                  : "border-slate-200"
              }`}
            >
              <div>
                <h3 className="text-lg font-semibold tracking-tight text-slate-900">
                  {modalMode === "edit" ? "Edit User" : "User Details"}
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  {modalMode === "edit"
                    ? "Update profile information and account permissions."
                    : "Complete profile information for this account."}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {modalMode === "details" ? (
                  <button
                    type="button"
                    onClick={() => openUserEditModal(selectedUser)}
                    className="rounded-md border border-blue-300 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                  >
                    Edit
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="grid max-h-[75vh] grid-cols-1 gap-4 overflow-y-auto px-5 py-4 sm:grid-cols-2">
              {modalMode === "edit" ? (
                <>
                  <div className="sm:col-span-2 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                          Profile Editor
                        </p>
                        <p className="mt-1 text-xs text-blue-800">
                          Update identity fields then save your changes.
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                          hasEditChanges
                            ? "border-amber-300 bg-amber-50 text-amber-700"
                            : "border-emerald-300 bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {hasEditChanges ? "Unsaved changes" : "No changes"}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          First Name
                        </span>
                        <input
                          value={editFirstName}
                          onChange={(event) => setEditFirstName(event.target.value)}
                          placeholder="First name"
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition-colors focus:border-blue-500"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          Last Name
                        </span>
                        <input
                          value={editLastName}
                          onChange={(event) => setEditLastName(event.target.value)}
                          placeholder="Last name"
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition-colors focus:border-blue-500"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-slate-700">
                          Email Address
                        </span>
                        <input
                          type="email"
                          value={editEmail}
                          onChange={(event) => setEditEmail(event.target.value)}
                          placeholder="Email"
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition-colors focus:border-blue-500"
                        />
                      </label>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => prepareEditState(selectedUser)}
                        disabled={isSavingEdit || !hasEditChanges}
                        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveInfo}
                        disabled={isSavingEdit || !hasEditChanges}
                        className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSavingEdit ? "Saving..." : "Save Info"}
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-xs font-semibold uppercase text-amber-700">
                      Account Actions
                    </p>
                    <p className="mt-1 text-xs text-amber-800">
                      Manage account access and admin privileges.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          openAccountActionModal("toggleActive");
                        }}
                        disabled={isTogglingActive}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                          selectedUser.is_active
                            ? "bg-rose-600 hover:bg-rose-700"
                            : "bg-emerald-600 hover:bg-emerald-700"
                        }`}
                      >
                        {isTogglingActive
                          ? "Updating..."
                          : selectedUser.is_active
                            ? "Disable Account"
                            : "Enable Account"}
                      </button>

                      {selectedUser.role === "doctor" ? (
                        <button
                          type="button"
                          onClick={() => {
                            openAccountActionModal("toggleAdmin");
                          }}
                          disabled={isTogglingAdmin}
                          className={`rounded-md px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                            selectedUser.is_admin_doctor
                              ? "bg-amber-600 hover:bg-amber-700"
                              : "bg-violet-600 hover:bg-violet-700"
                          }`}
                        >
                          {isTogglingAdmin
                            ? "Updating..."
                            : selectedUser.is_admin_doctor
                              ? "Remove Admin"
                              : "Make Admin"}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </>
              ) : null}

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Full Name
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {selectedUser.full_name}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Email
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900 break-all">
                  {selectedUser.email}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  User ID
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {selectedUser.user_display_id}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Staff ID
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {selectedUser.staff_display_id}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Role
                </p>
                <p className="mt-1 text-sm font-medium capitalize text-slate-900">
                  {selectedUser.role}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Status
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {selectedUser.is_active ? "Active" : "Inactive"}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Admin Doctor
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {selectedUser.is_admin_doctor ? "Yes" : "No"}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Created At
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {formatCreatedDateTime(selectedUser.created_at)}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {pendingAction ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 p-4"
          onClick={closeAccountActionModal}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h4 className="text-base font-semibold text-slate-900">
              {pendingAction.type === "toggleActive"
                ? pendingAction.user.is_active
                  ? "Disable account?"
                  : "Enable account?"
                : pendingAction.user.is_admin_doctor
                  ? "Remove admin access?"
                  : "Grant admin access?"}
            </h4>
            <p className="mt-2 text-sm text-slate-600">
              {pendingAction.type === "toggleActive"
                ? pendingAction.user.is_active
                  ? `This will disable login access for ${pendingAction.user.full_name || pendingAction.user.email}.`
                  : `This will restore login access for ${pendingAction.user.full_name || pendingAction.user.email}.`
                : pendingAction.user.is_admin_doctor
                  ? `This will remove admin doctor privileges from ${pendingAction.user.full_name || pendingAction.user.email}.`
                  : `This will grant admin doctor privileges to ${pendingAction.user.full_name || pendingAction.user.email}.`}
            </p>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeAccountActionModal}
                disabled={isTogglingActive || isTogglingAdmin}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleConfirmPendingAction();
                }}
                disabled={isTogglingActive || isTogglingAdmin}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 ${
                  pendingAction.type === "toggleActive"
                    ? pendingAction.user.is_active
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-emerald-600 hover:bg-emerald-700"
                    : pendingAction.user.is_admin_doctor
                      ? "bg-amber-600 hover:bg-amber-700"
                      : "bg-violet-600 hover:bg-violet-700"
                }`}
              >
                {isTogglingActive || isTogglingAdmin
                  ? "Updating..."
                  : pendingAction.type === "toggleActive"
                    ? pendingAction.user.is_active
                      ? "Disable Account"
                      : "Enable Account"
                    : pendingAction.user.is_admin_doctor
                      ? "Remove Admin"
                      : "Make Admin"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
