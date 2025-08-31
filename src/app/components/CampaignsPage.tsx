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
  Chip,
  Menu,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  Autocomplete,
} from "@mui/material";
import {
  Add,
  Search,
  Edit,
  Delete,
  PlayArrow,
  Pause,
  Stop,
  MoreVert,
  Visibility,
} from "@mui/icons-material";

interface Campaign {
  id: string;
  name: string;
  status: string;
  templateId: string;
  resumeId?: string;
  variables: string;
  createdAt: string;
  template?: {
    id: string;
    name: string;
  };
  resume?: {
    id: string;
    name: string;
  };
  stats: {
    total: number;
    queued: number;
    processing: number;
    drafted: number;
    failed: number;
    skipped: number;
  };
}

interface Template {
  id: string;
  name: string;
}

interface Resume {
  id: string;
  name: string;
}

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  company?: string;
}

interface AlertState {
  type: "success" | "error" | "info" | "warning";
  message: string;
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalCampaigns, setTotalCampaigns] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [campaignDialog, setCampaignDialog] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<
    Campaign | undefined
  >();
  const [alert, setAlert] = useState<AlertState | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(
    null
  );

  // Form data
  const [formData, setFormData] = useState({
    name: "",
    templateId: "",
    resumeId: "",
    contactIds: [] as string[],
    variables: "{}",
  });

  // Options for dropdowns
  const [templates, setTemplates] = useState<Template[]>([]);
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);

  useEffect(() => {
    loadCampaigns();
    loadTemplates();
    loadResumes();
    loadContacts();
  }, [page, rowsPerPage, searchTerm]);

  const loadCampaigns = async () => {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: rowsPerPage.toString(),
        ...(searchTerm && { search: searchTerm }),
      });

      const response = await fetch(`/api/campaigns?${params}`);
      const data = await response.json();

      setCampaigns(data.campaigns || []);
      setTotalCampaigns(data.pagination?.total || 0);
    } catch (error) {
      setAlert({ type: "error", message: "Failed to load campaigns" });
    } finally {
      setLoading(false);
    }
  };

  const loadTemplates = async () => {
    try {
      const response = await fetch("/api/templates");
      const data = await response.json();
      setTemplates(data.templates || []);
    } catch (error) {
      console.error("Failed to load templates:", error);
    }
  };

  const loadResumes = async () => {
    try {
      const response = await fetch("/api/resumes");
      const data = await response.json();
      setResumes(data.resumes || []);
    } catch (error) {
      console.error("Failed to load resumes:", error);
    }
  };

  const loadContacts = async () => {
    try {
      const response = await fetch("/api/contacts");
      const data = await response.json();
      setContacts(data.contacts || []);
    } catch (error) {
      console.error("Failed to load contacts:", error);
    }
  };

  const handleCreateCampaign = () => {
    setEditingCampaign(undefined);
    setFormData({
      name: "",
      templateId: "",
      resumeId: "",
      contactIds: [],
      variables: "{}",
    });
    setCampaignDialog(true);
  };

  const handleEditCampaign = (campaign: Campaign) => {
    setEditingCampaign(campaign);
    setFormData({
      name: campaign.name,
      templateId: campaign.templateId,
      resumeId: campaign.resumeId || "",
      contactIds: [],
      variables: campaign.variables,
    });
    setCampaignDialog(true);
  };

  const handleSubmitCampaign = async () => {
    try {
      const method = editingCampaign ? "PUT" : "POST";
      const url = editingCampaign
        ? `/api/campaigns/${editingCampaign.id}`
        : "/api/campaigns";

      const body = {
        ...formData,
        variables: JSON.parse(formData.variables || "{}"),
      };

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        setAlert({
          type: "success",
          message: `Campaign ${
            editingCampaign ? "updated" : "created"
          } successfully`,
        });
        setCampaignDialog(false);
        loadCampaigns();
      } else {
        const error = await response.json();
        setAlert({ type: "error", message: error.error || "Operation failed" });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Operation failed" });
    }
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    if (!confirm("Are you sure you want to delete this campaign?")) {
      return;
    }

    try {
      const response = await fetch(`/api/campaigns/${campaignId}`, {
        method: "DELETE",
      });

      if (response.ok) {
        setAlert({ type: "success", message: "Campaign deleted successfully" });
        loadCampaigns();
      } else {
        const error = await response.json();
        setAlert({ type: "error", message: error.error || "Delete failed" });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Delete failed" });
    }
  };

  const handleStatusChange = async (campaignId: string, newStatus: string) => {
    try {
      const response = await fetch(`/api/campaigns/${campaignId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (response.ok) {
        setAlert({
          type: "success",
          message: `Campaign ${
            newStatus === "running" ? "started" : newStatus
          }`,
        });
        loadCampaigns();
      } else {
        const error = await response.json();
        setAlert({
          type: "error",
          message: error.error || "Status change failed",
        });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Status change failed" });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "draft":
        return "default";
      case "running":
        return "primary";
      case "paused":
        return "warning";
      case "done":
        return "success";
      default:
        return "default";
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const handleMenuClick = (
    event: React.MouseEvent<HTMLElement>,
    campaign: Campaign
  ) => {
    setMenuAnchor(event.currentTarget);
    setSelectedCampaign(campaign);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
    setSelectedCampaign(null);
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
        <Typography variant="h4">Campaigns</Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={handleCreateCampaign}
        >
          Create Campaign
        </Button>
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
          <TextField
            fullWidth
            placeholder="Search campaigns..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search />
                </InputAdornment>
              ),
            }}
            sx={{ mb: 2 }}
          />

          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Template</TableCell>
                  <TableCell>Resume</TableCell>
                  <TableCell>Recipients</TableCell>
                  <TableCell>Progress</TableCell>
                  <TableCell>Created</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {campaigns.map((campaign) => (
                  <TableRow key={campaign.id}>
                    <TableCell>
                      <Typography variant="subtitle2">
                        {campaign.name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={campaign.status}
                        color={getStatusColor(campaign.status) as any}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      {campaign.template?.name || "No template"}
                    </TableCell>
                    <TableCell>
                      {campaign.resume?.name || "No resume"}
                    </TableCell>
                    <TableCell>{campaign.stats.total}</TableCell>
                    <TableCell>
                      <Box>
                        <Typography variant="body2">
                          Drafted: {campaign.stats.drafted}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          Failed: {campaign.stats.failed}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>{formatDate(campaign.createdAt)}</TableCell>
                    <TableCell>
                      <IconButton onClick={(e) => handleMenuClick(e, campaign)}>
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
            count={totalCampaigns}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) =>
              setRowsPerPage(parseInt(e.target.value))
            }
          />
        </CardContent>
      </Card>

      {/* Campaign Dialog */}
      <Dialog
        open={campaignDialog}
        onClose={() => setCampaignDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          {editingCampaign ? "Edit Campaign" : "Create Campaign"}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <TextField
              fullWidth
              label="Campaign Name"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              required
              sx={{ mb: 2 }}
            />

            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>Template</InputLabel>
              <Select
                value={formData.templateId}
                label="Template"
                onChange={(e) =>
                  setFormData({ ...formData, templateId: e.target.value })
                }
              >
                {templates.map((template) => (
                  <MenuItem key={template.id} value={template.id}>
                    {template.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>Resume (Optional)</InputLabel>
              <Select
                value={formData.resumeId}
                label="Resume (Optional)"
                onChange={(e) =>
                  setFormData({ ...formData, resumeId: e.target.value })
                }
              >
                <MenuItem value="">No resume</MenuItem>
                {resumes.map((resume) => (
                  <MenuItem key={resume.id} value={resume.id}>
                    {resume.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Autocomplete
              multiple
              options={contacts}
              getOptionLabel={(option) =>
                `${option.firstName} ${option.lastName} (${option.email})`
              }
              value={contacts.filter((contact) =>
                formData.contactIds.includes(contact.id)
              )}
              onChange={(_, newValue) =>
                setFormData({
                  ...formData,
                  contactIds: newValue.map((contact) => contact.id),
                })
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Recipients"
                  placeholder="Select contacts..."
                />
              )}
              sx={{ mb: 2 }}
            />

            <TextField
              fullWidth
              label="Variables (JSON)"
              multiline
              rows={4}
              value={formData.variables}
              onChange={(e) =>
                setFormData({ ...formData, variables: e.target.value })
              }
              placeholder='{"customVariable": "value"}'
              helperText="Additional variables for template rendering"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCampaignDialog(false)}>Cancel</Button>
          <Button
            onClick={handleSubmitCampaign}
            variant="contained"
            disabled={
              !formData.name ||
              !formData.templateId ||
              formData.contactIds.length === 0
            }
          >
            {editingCampaign ? "Update" : "Create"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Action Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleMenuClose}
      >
        <MenuItem
          onClick={() => {
            if (selectedCampaign) handleEditCampaign(selectedCampaign);
            handleMenuClose();
          }}
        >
          <Edit sx={{ mr: 1 }} />
          Edit
        </MenuItem>
        {selectedCampaign?.status === "draft" && (
          <MenuItem
            onClick={() => {
              if (selectedCampaign)
                handleStatusChange(selectedCampaign.id, "running");
              handleMenuClose();
            }}
          >
            <PlayArrow sx={{ mr: 1 }} />
            Start Campaign
          </MenuItem>
        )}
        {selectedCampaign?.status === "running" && (
          <MenuItem
            onClick={() => {
              if (selectedCampaign)
                handleStatusChange(selectedCampaign.id, "paused");
              handleMenuClose();
            }}
          >
            <Pause sx={{ mr: 1 }} />
            Pause Campaign
          </MenuItem>
        )}
        {selectedCampaign?.status === "paused" && (
          <MenuItem
            onClick={() => {
              if (selectedCampaign)
                handleStatusChange(selectedCampaign.id, "running");
              handleMenuClose();
            }}
          >
            <PlayArrow sx={{ mr: 1 }} />
            Resume Campaign
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            if (selectedCampaign) handleDeleteCampaign(selectedCampaign.id);
            handleMenuClose();
          }}
        >
          <Delete sx={{ mr: 1 }} />
          Delete
        </MenuItem>
      </Menu>
    </Box>
  );
}
