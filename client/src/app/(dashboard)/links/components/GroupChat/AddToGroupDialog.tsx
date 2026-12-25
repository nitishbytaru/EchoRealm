"use client";

import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "@/hooks/use-toast";
import { Search, Plus, X } from "lucide-react";

import { useInputValidation } from "@/hooks/useInputValidation";
import { updateMembersInGroupApi, searchEchoLinkFriendsApi } from "@/api/echo_link.api";
import { addToMyPrivateChatRooms, setSelectedChat } from "@/store/slices/echo_link.slice";
import { errorMessage } from "@/lib/api";
import { RootState } from "@/store/store";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface AddToGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const AddToGroupDialog: React.FC<AddToGroupDialogProps> = ({
  open,
  onOpenChange,
}) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state: RootState) => state.auth);
  const { selectedChat } = useSelector((state: RootState) => state.echoLink);

  const search = useInputValidation("");

  // Mounted each time it opens, so a cancelled change doesn't come back.
  const [groupMembers, setGroupMembers] = useState<any[]>(() =>
    (selectedChat?.groupChatRoomMembers || []).map((m: any) => ({ id: m._id, username: m.username }))
  );
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (search.value) {
        searchEchoLinkFriendsApi(search.value)
          .then((users) => {
            const filteredUsers = users.filter(
              (field: any) => field._id !== user?._id
            );
            setSearchResults(filteredUsers);
          })
          .catch((err) => console.error(err));
      } else {
        setSearchResults([]);
      }
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [search.value, user?._id]);

  function addGroupMember(selectedUser: any) {
    if (!groupMembers.some((member) => member.id === selectedUser.id)) {
      setGroupMembers((prev) => [...prev, selectedUser]);
    }
    search.clear();
  }

  function removeLocalGroupMember(id: string) {
    setGroupMembers((prev) => prev.filter((member) => member.id !== id));
  }

  const addMembersToGroup = async () => {
    const groupId = selectedChat?._id;
    if (!groupId) return;

    try {
      setIsPending(true);
      const response = await updateMembersInGroupApi({
        groupId,
        groupMembers,
      });
      dispatch(addToMyPrivateChatRooms(response.data.newGroupDetails));
      dispatch(setSelectedChat(response.data.newGroupDetails));
      toast.success("Group members updated successfully");
      onOpenChange(false);
    } catch (error) {
      console.error("Error adding group members:", error);
      toast.error(errorMessage(error, "Failed to add group members. Please try again."));
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-popover border-border text-popover-foreground sm:max-w-md max-h-[90vh] overflow-y-auto rounded-xl">
        <DialogHeader>
          <DialogTitle className="text-sm font-bold text-foreground">
            Add Members to {selectedChat?.groupName || "Group"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Search Users */}
          <div className="space-y-1.5 relative">
            <label htmlFor="group-add-search" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Search users to add</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/75" />
              <Input
                id="group-add-search"
                type="text"
                placeholder="Search friends..."
                value={search.value}
                onChange={search.changeHandler}
                className="pl-9 bg-background border-border text-foreground placeholder:text-muted-foreground "
              />
            </div>

            {search.value && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-popover border-2 border-[var(--nb-border-color)] rounded-lg shadow-2xl max-h-40 overflow-y-auto z-50 p-1 divide-y divide-border">
                {searchResults?.length > 0 ? (
                  searchResults.map((searchUser) => (
                    <button
                      type="button"
                      key={searchUser._id}
                      onClick={() =>
                        addGroupMember({
                          id: searchUser._id,
                          username: searchUser.username,
                        })
                      }
                      className="flex w-full items-center justify-between p-2 rounded-lg hover:bg-accent"
                    >
                      <div className="flex items-center gap-2">
                        <Avatar className="h-7 w-7">
                          <AvatarImage src={searchUser?.avatar?.url} />
                          <AvatarFallback className="bg-muted text-nb-accent-text text-xs border-2 border-[var(--nb-border-color)]">
                            {searchUser.username.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-xs font-medium">@{searchUser.username}</span>
                      </div>
                      <Plus className="h-3.5 w-3.5 text-nb-accent-text" />
                    </button>
                  ))
                ) : (
                  <div className="p-3 text-center text-xs text-muted-foreground">No users found</div>
                )}
              </div>
            )}
          </div>

          {/* Current group members */}
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Selected Members ({groupMembers.length})</p>
            <div className="flex flex-wrap gap-1.5 p-2 bg-muted border-2 border-[var(--nb-border-color)] rounded-xl max-h-40 overflow-y-auto">
              {groupMembers.map((member) => (
                <span
                  key={member.id}
                  className="inline-flex items-center gap-1 bg-nb-accent/15 border border-[var(--nb-border-color)] text-nb-accent-text text-xs font-medium pl-3 pr-1 py-0.5 rounded-full"
                >
                  @{member.username}
                  {member.id !== user?._id && <button
                    type="button"
                    onClick={() => removeLocalGroupMember(member.id)}
                      aria-label={`Remove @${member.username}`}
                    className="flex size-8 items-center justify-center text-nb-accent-text hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <DialogClose render={
            <Button variant="ghost" className="hover:bg-accent text-muted-foreground hover:text-foreground text-xs rounded-lg h-9">
              Cancel
            </Button>
          } />
          <Button
            onClick={addMembersToGroup}
            loading={isPending}
            disabled={groupMembers.length === 0}
            className=" text-xs px-4 rounded-lg h-9 tap-interactive"
          >
            Update Members
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AddToGroupDialog;
