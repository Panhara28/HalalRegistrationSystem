"use client";

// Cloned from the Business Registration nominee-shareholder admin's
// /en/secured/admin/roles/:id/edit ("Edit"): Role Name/Description +
// Save Details, and a Module Permissions matrix (Create/Read/Update/
// Delete per module) with click-to-toggle cells + Save Permissions.
// Dropped "Clone from role..." — with only two roles total, cloning
// buys nothing a manual toggle doesn't already give you in a couple of
// clicks. See role-permission.tsx and models/role.model.ts (API side)
// for why these permissions aren't enforced yet.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type Permission = {
  module: string;
  create?: boolean;
  read?: boolean;
  update?: boolean;
  delete?: boolean;
  allocate?: boolean;
  assign?: boolean;
  approve?: boolean;
  reject?: boolean;
  return?: boolean;
};

type ActionKey = keyof Omit<Permission, "module">;

// "Approval" uses the review-workflow actions instead of the generic
// CRUD set every other module uses — rendered as its own table below
// rather than trying to force two different column sets into one grid.
const APPROVAL_MODULE = "Approval";
const CRUD_ACTIONS: ActionKey[] = ["create", "read", "update", "delete"];
const APPROVAL_ACTIONS: ActionKey[] = ["allocate", "assign", "approve", "reject", "return"];

export default function RoleEdit({ id }: { id: string }) {
  const router = useRouter();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingDetails, setSavingDetails] = useState(false);
  const [savingPermissions, setSavingPermissions] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setLoadError(null);
    apiFetch<any>(`/admin/roles/${id}`)
      .then((res) => {
        if (!isMounted) return;
        const role = res.data;
        setName(role?.name || "");
        setDescription(role?.description || "");
        setPermissions(Array.isArray(role?.permissions) ? role.permissions : []);
      })
      .catch((err) => {
        if (!isMounted) return;
        setLoadError((err as Error)?.message || "Unable to load role.");
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [id]);

  const toggleCell = (module: string, action: ActionKey) => {
    setPermissions((prev) =>
      prev.map((p) => (p.module === module ? { ...p, [action]: !p[action] } : p)),
    );
  };

  const crudPermissions = permissions.filter((p) => p.module !== APPROVAL_MODULE);
  const approvalPermission = permissions.find((p) => p.module === APPROVAL_MODULE);

  const handleSaveDetails = async () => {
    setSavingDetails(true);
    try {
      await apiFetch(`/admin/roles/${id}/details`, {
        method: "PUT",
        body: JSON.stringify({ name, description }),
      });
      toast({ variant: "success", title: "Role details saved" });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Error",
        description: (err as Error)?.message || "Failed to save role details.",
      });
    } finally {
      setSavingDetails(false);
    }
  };

  const handleSavePermissions = async () => {
    setSavingPermissions(true);
    try {
      await apiFetch(`/admin/roles/${id}/permissions`, {
        method: "PUT",
        body: JSON.stringify({ permissions }),
      });
      toast({ variant: "success", title: "Permissions saved" });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Error",
        description: (err as Error)?.message || "Failed to save permissions.",
      });
    } finally {
      setSavingPermissions(false);
    }
  };

  if (isLoading) return <p className="text-sm text-gray-500">Loading...</p>;

  if (loadError) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => router.push("/role-permission/assign")}>
          <ArrowLeft className="h-4 w-4" /> Back to list
        </Button>
        <p className="text-sm text-red-600">{loadError}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Button variant="outline" size="sm" onClick={() => router.push("/role-permission/assign")}>
        <ArrowLeft className="h-4 w-4" /> Back to list
      </Button>

      <h1 className="text-2xl font-semibold text-gray-900">Edit</h1>

      <div className="max-w-2xl rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Role Name</Label>
            <div className="relative">
              <ShieldCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input value={name} onChange={(e) => setName(e.target.value)} className="pl-9" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
          <Button onClick={handleSaveDetails} disabled={savingDetails || !name.trim()}>
            {savingDetails ? "Saving..." : "Save Details"}
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-gray-900">Module Permissions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Module</th>
                {CRUD_ACTIONS.map((action) => (
                  <th key={action} className="px-4 py-3 text-center uppercase">
                    {action}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {crudPermissions.map((permission, index) => (
                <tr
                  key={permission.module}
                  className={index % 2 === 0 ? "bg-white" : "bg-blue-50/40"}
                >
                  <td className="px-4 py-3 font-medium text-gray-900">{permission.module}</td>
                  {CRUD_ACTIONS.map((action) => (
                    <td key={action} className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => toggleCell(permission.module, action)}
                        className={cn(
                          "inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors",
                          permission[action]
                            ? "bg-green-100 text-green-600 hover:bg-green-200"
                            : "bg-gray-100 text-gray-400 hover:bg-gray-200",
                        )}
                      >
                        {permission[action] ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <X className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {approvalPermission && (
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-gray-900">Approval Permissions</h2>
            <p className="mt-1 text-xs text-gray-500">
              Controls the review-workflow actions on requests and applications: routing to a
              department, handing off to an officer, and deciding the outcome.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs font-semibold text-gray-500">
                <tr>
                  <th className="px-4 py-3 text-left">Module</th>
                  {APPROVAL_ACTIONS.map((action) => (
                    <th key={action} className="px-4 py-3 text-center uppercase">
                      {action}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-4 py-3 font-medium text-gray-900">
                    {approvalPermission.module}
                  </td>
                  {APPROVAL_ACTIONS.map((action) => (
                    <td key={action} className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => toggleCell(approvalPermission.module, action)}
                        className={cn(
                          "inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors",
                          approvalPermission[action]
                            ? "bg-green-100 text-green-600 hover:bg-green-200"
                            : "bg-gray-100 text-gray-400 hover:bg-gray-200",
                        )}
                      >
                        {approvalPermission[action] ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <X className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <Button onClick={handleSavePermissions} disabled={savingPermissions}>
          {savingPermissions ? "Saving..." : "Save Permissions"}
        </Button>
      </div>
    </div>
  );
}
