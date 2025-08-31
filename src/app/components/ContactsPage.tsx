"use client";

import { useState, useEffect } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  IconButton,
  Chip,
  Alert,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TablePagination,
  InputAdornment,
  Fab,
  Menu,
  MenuItem,
} from "@mui/material";
import {
  Add,
  Search,
  Edit,
  Delete,
  Upload,
  MoreVert,
  Block,
  CheckCircle,
} from "@mui/icons-material";

interface Contact {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  company?: string;
  role?: string;
  custom: any;
  blocklist: boolean;
  createdAt: string;
}

interface ContactDialogProps {
  open: boolean;
  contact?: Contact;
  onClose: () => void;
  onSave: (contact: any) => void;
}

function ContactDialog({ open, contact, onClose, onSave }: ContactDialogProps) {
  const [formData, setFormData] = useState({
    email: "",
    firstName: "",
    lastName: "",
    company: "",
    role: "",
    blocklist: false,
  });

  useEffect(() => {
    if (contact) {
      setFormData({
        email: contact.email,
        firstName: contact.firstName || "",
        lastName: contact.lastName || "",
        company: contact.company || "",
        role: contact.role || "",
        blocklist: contact.blocklist,
      });
    } else {
      setFormData({
        email: "",
        firstName: "",
        lastName: "",
        company: "",
        role: "",
        blocklist: false,
      });
    }
  }, [contact, open]);

  const handleSubmit = () => {
    onSave(formData);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{contact ? "Edit Contact" : "Add Contact"}</DialogTitle>
      <DialogContent>
        <Box sx={{ mt: 2, display: "flex", flexDirection: "column", gap: 2 }}>
          <TextField
            fullWidth
            label="Email"
            type="email"
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
            required
          />
          <Box sx={{ display: "flex", gap: 2 }}>
            <TextField
              fullWidth
              label="First Name"
              value={formData.firstName}
              onChange={(e) =>
                setFormData({ ...formData, firstName: e.target.value })
              }
            />
            <TextField
              fullWidth
              label="Last Name"
              value={formData.lastName}
              onChange={(e) =>
                setFormData({ ...formData, lastName: e.target.value })
              }
            />
          </Box>
          <TextField
            fullWidth
            label="Company"
            value={formData.company}
            onChange={(e) =>
              setFormData({ ...formData, company: e.target.value })
            }
          />
          <TextField
            fullWidth
            label="Role/Title"
            value={formData.role}
            onChange={(e) => setFormData({ ...formData, role: e.target.value })}
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          disabled={!formData.email}
        >
          {contact ? "Update" : "Add"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalContacts, setTotalContacts] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [contactDialog, setContactDialog] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | undefined>();
  const [importDialog, setImportDialog] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [alert, setAlert] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);

  useEffect(() => {
    loadContacts();
  }, [page, rowsPerPage, searchTerm]);

  const loadContacts = async () => {
    try {
      const params = new URLSearchParams({
        page: String(page + 1),
        limit: String(rowsPerPage),
        search: searchTerm,
      });

      const response = await fetch(`/api/contacts?${params}`);
      const data = await response.json();

      setContacts(data.contacts || []);
      setTotalContacts(data.pagination?.total || 0);
    } catch (error) {
      setAlert({ type: "error", message: "Failed to load contacts" });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveContact = async (contactData: any) => {
    try {
      const isEditing = !!editingContact;
      const url = isEditing
        ? `/api/contacts/${editingContact.id}`
        : "/api/contacts";
      const method = isEditing ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contactData),
      });

      if (response.ok) {
        setAlert({
          type: "success",
          message: `Contact ${isEditing ? "updated" : "created"} successfully`,
        });
        setContactDialog(false);
        setEditingContact(undefined);
        loadContacts();
      } else {
        const error = await response.json();
        setAlert({
          type: "error",
          message: error.error || "Failed to save contact",
        });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Failed to save contact" });
    }
  };

  const handleDeleteContact = async (contactId: string) => {
    if (!confirm("Are you sure you want to delete this contact?")) {
      return;
    }

    try {
      const response = await fetch(`/api/contacts/${contactId}`, {
        method: "DELETE",
      });

      if (response.ok) {
        setAlert({ type: "success", message: "Contact deleted successfully" });
        loadContacts();
      } else {
        const error = await response.json();
        setAlert({
          type: "error",
          message: error.error || "Failed to delete contact",
        });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Failed to delete contact" });
    }

    setAnchorEl(null);
    setSelectedContact(null);
  };

  const handleImportContacts = async () => {
    if (!importFile) return;

    setImporting(true);
    const formData = new FormData();
    formData.append("file", importFile);

    try {
      const response = await fetch("/api/contacts/import", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (response.ok) {
        const { results } = data;
        setAlert({
          type: "success",
          message: `Import completed: ${results.imported} imported, ${results.skipped} skipped, ${results.errors.length} errors`,
        });
        setImportDialog(false);
        setImportFile(null);
        loadContacts();
      } else {
        setAlert({
          type: "error",
          message: data.error || "Failed to import contacts",
        });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Failed to import contacts" });
    } finally {
      setImporting(false);
    }
  };

  const handleMenuClick = (
    event: React.MouseEvent<HTMLElement>,
    contact: Contact
  ) => {
    setAnchorEl(event.currentTarget);
    setSelectedContact(contact);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedContact(null);
  };

  if (loading) {
    return <LinearProgress />;
  }

  return (
    <Box>
      <Box
        display="flex"
        justifyContent="space-between"
        alignItems="center"
        mb={3}
      >
        <Typography variant="h4">Contacts</Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<Upload />}
            onClick={() => setImportDialog(true)}
            sx={{ mr: 1 }}
          >
            Import CSV
          </Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setContactDialog(true)}
          >
            Add Contact
          </Button>
        </Box>
      </Box>

      {alert && (
        <Alert
          severity={alert.type}
          onClose={() => setAlert(null)}
          sx={{ mb: 2 }}
        >
          {alert.message}
        </Alert>
      )}

      <Card>
        <CardContent>
          <Box mb={2}>
            <TextField
              fullWidth
              placeholder="Search contacts..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search />
                  </InputAdornment>
                ),
              }}
            />
          </Box>

          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Company</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {contacts.map((contact) => (
                  <TableRow key={contact.id}>
                    <TableCell>
                      {[contact.firstName, contact.lastName]
                        .filter(Boolean)
                        .join(" ") || "-"}
                    </TableCell>
                    <TableCell>{contact.email}</TableCell>
                    <TableCell>{contact.company || "-"}</TableCell>
                    <TableCell>{contact.role || "-"}</TableCell>
                    <TableCell>
                      {contact.blocklist ? (
                        <Chip
                          label="Blocked"
                          color="error"
                          size="small"
                          icon={<Block />}
                        />
                      ) : (
                        <Chip
                          label="Active"
                          color="success"
                          size="small"
                          icon={<CheckCircle />}
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      <IconButton
                        size="small"
                        onClick={(e) => handleMenuClick(e, contact)}
                      >
                        <MoreVert />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={totalContacts}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10));
              setPage(0);
            }}
          />
        </CardContent>
      </Card>

      {/* Contact Dialog */}
      <ContactDialog
        open={contactDialog}
        contact={editingContact}
        onClose={() => {
          setContactDialog(false);
          setEditingContact(undefined);
        }}
        onSave={handleSaveContact}
      />

      {/* Import Dialog */}
      <Dialog
        open={importDialog}
        onClose={() => setImportDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Import Contacts from CSV</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              CSV should contain columns: email (required), firstName, lastName,
              company, role
            </Typography>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setImportFile(e.target.files?.[0] || null)}
              style={{ marginTop: 16 }}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImportDialog(false)}>Cancel</Button>
          <Button
            onClick={handleImportContacts}
            variant="contained"
            disabled={importing || !importFile}
          >
            {importing ? "Importing..." : "Import"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Contact Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem
          onClick={() => {
            setEditingContact(selectedContact!);
            setContactDialog(true);
            handleMenuClose();
          }}
        >
          <Edit sx={{ mr: 1 }} /> Edit
        </MenuItem>
        <MenuItem onClick={() => handleDeleteContact(selectedContact!.id)}>
          <Delete sx={{ mr: 1 }} /> Delete
        </MenuItem>
      </Menu>
    </Box>
  );
}
