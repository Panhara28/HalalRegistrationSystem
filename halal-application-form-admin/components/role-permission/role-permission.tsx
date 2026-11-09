"use client";

// Cloned from the Business Registration nominee-shareholder admin's
// /en/secured/admin/roles ("Role & Permission"): Add Role, Search +
// Reset + Search, and a table of roles with live user counts, Edit
// (see role-edit.tsx), and Delete. A role added here is inert — it
// can never be assigned to a real user, since User.role is a strict
// "admin"|"reviewer" enum (see role-add.tsx and the API-side note in
// models/role.model.ts). Delete removes only the Role document
// (name/description/matrix) — never the underlying enum value, so
// users keep working under their existing role string either way.
// Deleting is always allowed, with no in-use block: since only two
// roles cover every account, both can never hit zero users at once,
// so a "blocked while in use" rule would make deletion permanently
// impossible here.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search, ShieldCheck, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

type Role = {
  id: string;
  key: string;
  name: string;
  description: string;
  userCount: number;
};

export default function RolePermission() {
  const router = useRouter();
  const { toast } = useToast();
  const [roles, setRoles] = useState<Role[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Role | null>(null);
  const [searchValue, setSearchValue] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  const loadRoles = (search = appliedSearch) => {
    setIsLoading(true);
    setLoadError(null);
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    const query = params.toString();
    return apiFetch<any[]>(`/admin/roles${query ? `?${query}` : ""}`)
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setRoles(
          list.map((r) => ({
            id: String(r._id),
            key: String(r.key),
            name: String(r.name),
            description: String(r.description || "-"),
            userCount: Number(r.userCount || 0),
          })),
        );
      })
      .catch((err) => {
        setLoadError((err as Error)?.message || "Unable to load roles.");
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  useEffect(() => {
    loadRoles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const role = pendingDelete;
    setDeletingId(role.id);
    try {
      await apiFetch(`/admin/roles/${role.id}`, { method: "DELETE" });
      toast({ variant: "success", title: "Role deleted" });
      setPendingDelete(null);
      loadRoles();
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Error",
        description: (err as Error)?.message || "Failed to delete role.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleSearch = () => {
    setAppliedSearch(searchValue);
    loadRoles(searchValue);
  };

  const handleReset = () => {
    setSearchValue("");
    setAppliedSearch("");
    loadRoles("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Role & Permission</h1>
          <p className="text-sm text-gray-500">Manage staff roles and what each one can access.</p>
        </div>
        <Button onClick={() => router.push("/role-permission/add")}>
          <Plus className="h-4 w-4" />
          Add Role
        </Button>
      </div>

      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      ) : null}

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 space-y-2 min-w-[220px]">
            <Label>Search</Label>
            <Input
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSearch();
              }}
              placeholder="Role name"
            />
          </div>
          <Button variant="outline" onClick={handleReset}>
            Reset
          </Button>
          <Button onClick={handleSearch}>
            <Search className="h-4 w-4" />
            Search
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Description</th>
                <th className="px-4 py-3 text-left">Users</th>
                <th className="px-4 py-3 text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-gray-500">
                    Loading...
                  </td>
                </tr>
              ) : roles.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-gray-500">
                    No roles found.
                  </td>
                </tr>
              ) : (
                roles.map((role, index) => (
                  <tr key={role.id} className={index % 2 === 0 ? "bg-white" : "bg-blue-50/40"}>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-blue-600" />
                        {role.name}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{role.description}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 text-gray-600">
                        <Users className="h-3.5 w-3.5" />
                        {role.userCount}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => router.push(`/role-permission/${role.id}/edit`)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(role)}
                          disabled={deletingId === role.id}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-dashed border-gray-300 bg-white px-6 py-4 text-center">
        <p className="text-sm text-gray-500">
          The Approval column (Allocate/Assign/Return/Reject/Approve) is enforced live by the API
          for every role — changes here take effect on the next action. Every other module's
          permissions are stored for reference only and not yet enforced.
        </p>
      </div>

      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete "{pendingDelete?.name}"?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            {pendingDelete && pendingDelete.userCount > 0 ? (
              <>
                <strong>{pendingDelete.userCount} user(s)</strong> currently have this role. They'll
                keep working under it, but its name, description, and permission matrix will
                disappear from this page.
              </>
            ) : (
              "This can't be undone."
            )}
          </p>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" disabled={deletingId === pendingDelete?.id}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              onClick={confirmDelete}
              disabled={deletingId === pendingDelete?.id}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deletingId === pendingDelete?.id ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
