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
  List,
  ListItem,
  ListItemText,
  Divider,
  Link,
} from "@mui/material";
import {
  Upload,
  Delete,
  Refresh,
  Description,
  Visibility,
  Edit,
} from "@mui/icons-material";

interface Resume {
  id: string;
  name: string;
  contentType: string;
  createdAt: string;
  updatedAt: string;
  fileSha256: string;
  hasValidSummary: boolean;
  latestSummary: any;
}

interface AlertState {
  type: "success" | "error" | "info" | "warning";
  message: string;
}

export default function ResumesPage() {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [alert, setAlert] = useState<AlertState | null>(null);
  const [selectedSummary, setSelectedSummary] = useState<any>(null);
  const [summaryDialogOpen, setSummaryDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingSummary, setEditingSummary] = useState<any>(null);
  const [editingResumeId, setEditingResumeId] = useState<string>("");

  useEffect(() => {
    loadResumes();
  }, []);

  const loadResumes = async () => {
    try {
      const response = await fetch("/api/resumes");
      const data = await response.json();
      setResumes(data.resumes || []);
    } catch (error) {
      setAlert({ type: "error", message: "Failed to load resumes" });
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setFileName(file.name.replace(/\.[^/.]+$/, "")); // Remove extension
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !fileName) {
      setAlert({
        type: "error",
        message: "Please select a file and enter a name",
      });
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("name", fileName);

    try {
      const response = await fetch("/api/resumes", {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        setAlert({ type: "success", message: "Resume uploaded successfully" });
        setUploadDialogOpen(false);
        setFileName("");
        setSelectedFile(null);
        loadResumes();
      } else {
        const error = await response.json();
        setAlert({ type: "error", message: error.error || "Upload failed" });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Upload failed" });
    } finally {
      setUploading(false);
    }
  };

  const handleRefresh = async (resumeId: string) => {
    try {
      const response = await fetch(`/api/resumes/${resumeId}/summary`, {
        method: "POST",
      });

      if (response.ok) {
        setAlert({ type: "success", message: "Resume refresh queued" });
        loadResumes();
      } else {
        const error = await response.json();
        setAlert({ type: "error", message: error.error || "Refresh failed" });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Refresh failed" });
    }
  };

  const handleDelete = async (resumeId: string) => {
    if (!confirm("Are you sure you want to delete this resume?")) {
      return;
    }

    try {
      const response = await fetch(`/api/resumes/${resumeId}`, {
        method: "DELETE",
      });

      if (response.ok) {
        setAlert({ type: "success", message: "Resume deleted successfully" });
        loadResumes();
      } else {
        const error = await response.json();
        setAlert({ type: "error", message: error.error || "Delete failed" });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Delete failed" });
    }
  };

  const handleViewSummary = (resume: Resume) => {
    // The summary data is in latestSummary.summaryJson
    setSelectedSummary(resume.latestSummary?.summaryJson);
    setSummaryDialogOpen(true);
  };

  const handleEditSummary = (resume: Resume) => {
    setEditingResumeId(resume.id);
    setEditingSummary({ ...resume.latestSummary?.summaryJson });
    setEditDialogOpen(true);
  };

  const handleSaveEdit = async () => {
    try {
      const response = await fetch(`/api/resumes/${editingResumeId}/summary`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summaryData: editingSummary,
        }),
      });

      if (response.ok) {
        setAlert({ type: "success", message: "Summary updated successfully" });
        setEditDialogOpen(false);
        loadResumes();
      } else {
        const error = await response.json();
        setAlert({ type: "error", message: error.error || "Update failed" });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Update failed" });
    }
  };

  const handleEditFieldChange = (field: string, value: any) => {
    setEditingSummary((prev: any) => ({
      ...prev,
      [field]: value,
    }));
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getContentTypeIcon = (contentType: string) => {
    return <Description />;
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
        <Typography variant="h4">Resumes</Typography>
        <Button
          variant="contained"
          startIcon={<Upload />}
          onClick={() => setUploadDialogOpen(true)}
        >
          Upload Resume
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

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
          gap: 3,
        }}
      >
        {resumes.map((resume) => (
          <Card key={resume.id}>
            <CardContent>
              <Box display="flex" alignItems="center" mb={2}>
                {getContentTypeIcon(resume.contentType)}
                <Typography variant="h6" sx={{ ml: 1, flexGrow: 1 }}>
                  {resume.name}
                </Typography>
                <IconButton
                  size="small"
                  onClick={() => handleRefresh(resume.id)}
                  title="Refresh Summary"
                >
                  <Refresh />
                </IconButton>
                <IconButton
                  size="small"
                  onClick={() => handleDelete(resume.id)}
                  title="Delete Resume"
                >
                  <Delete />
                </IconButton>
              </Box>

              <Box mb={2}>
                {resume.hasValidSummary ? (
                  <Box display="flex" gap={1}>
                    <Chip label="Summary Ready" color="success" size="small" />
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Visibility />}
                      onClick={() => handleViewSummary(resume)}
                    >
                      View Summary
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Edit />}
                      onClick={() => handleEditSummary(resume)}
                    >
                      Edit
                    </Button>
                  </Box>
                ) : (
                  <Chip label="Processing..." color="warning" size="small" />
                )}
              </Box>

              <Typography variant="body2" color="text.secondary">
                Uploaded: {formatDate(resume.createdAt)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Type: {resume.contentType}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Box>

      {resumes.length === 0 && (
        <Box textAlign="center" py={8}>
          <Typography variant="h6" color="text.secondary">
            No resumes uploaded yet
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Upload your first resume to get started
          </Typography>
        </Box>
      )}

      {/* Upload Dialog */}
      <Dialog
        open={uploadDialogOpen}
        onClose={() => setUploadDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Upload Resume</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <input
              type="file"
              accept=".pdf,.txt,.md,.docx"
              onChange={handleFileSelect}
              style={{ marginBottom: 16 }}
            />
            <TextField
              fullWidth
              label="Resume Name"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              placeholder="e.g., Senior Backend Developer Resume"
              sx={{ mt: 2 }}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUploadDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleUpload}
            variant="contained"
            disabled={uploading || !selectedFile || !fileName}
          >
            {uploading ? "Uploading..." : "Upload"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Summary Modal */}
      <Dialog
        open={summaryDialogOpen}
        onClose={() => setSummaryDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Resume Summary</DialogTitle>
        <DialogContent>
          {selectedSummary && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="h6" gutterBottom>
                {selectedSummary.headline}
              </Typography>

              <Divider sx={{ my: 2 }} />

              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Core Skills:
              </Typography>
              <Box sx={{ mb: 2 }}>
                {selectedSummary.coreSkills?.map(
                  (skill: string, index: number) => (
                    <Chip
                      key={index}
                      label={skill}
                      size="small"
                      sx={{ mr: 1, mb: 1 }}
                    />
                  )
                )}
              </Box>

              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Key Highlights:
              </Typography>
              <List dense>
                {selectedSummary.highlights?.map(
                  (highlight: string, index: number) => (
                    <ListItem key={index}>
                      <ListItemText primary={highlight} />
                    </ListItem>
                  )
                )}
              </List>

              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Recent Experience:
              </Typography>
              <List dense sx={{ mb: 2 }}>
                {selectedSummary.recentCompanies?.map(
                  (experience: any, index: number) => (
                    <ListItem key={index}>
                      <ListItemText
                        primary={`${experience.role} at ${experience.name}`}
                        secondary={
                          <Box>
                            <Typography variant="body2" color="text.secondary">
                              {experience.from} - {experience.to}
                            </Typography>
                            {experience.description && (
                              <Typography variant="body2" sx={{ mt: 0.5 }}>
                                {experience.description}
                              </Typography>
                            )}
                          </Box>
                        }
                      />
                    </ListItem>
                  )
                )}
              </List>

              {selectedSummary.proofPoints &&
                selectedSummary.proofPoints.length > 0 && (
                  <>
                    <Typography
                      variant="subtitle1"
                      gutterBottom
                      fontWeight="bold"
                    >
                      Proof Points:
                    </Typography>
                    <List dense>
                      {selectedSummary.proofPoints.map(
                        (point: any, index: number) => (
                          <ListItem key={index}>
                            <ListItemText
                              primary={point.metric}
                              secondary={point.value}
                            />
                          </ListItem>
                        )
                      )}
                    </List>
                  </>
                )}

              {selectedSummary.links && selectedSummary.links.length > 0 && (
                <>
                  <Typography
                    variant="subtitle1"
                    gutterBottom
                    fontWeight="bold"
                  >
                    Links:
                  </Typography>
                  <List dense>
                    {selectedSummary.links.map((link: any, index: number) => (
                      <ListItem key={index}>
                        <ListItemText
                          primary={
                            <Link
                              href={link.url}
                              target="_blank"
                              rel="noopener"
                            >
                              {link.type}
                            </Link>
                          }
                          secondary={link.url}
                        />
                      </ListItem>
                    ))}
                  </List>
                </>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSummaryDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Edit Summary Modal */}
      <Dialog
        open={editDialogOpen}
        onClose={() => setEditDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Edit Resume Summary</DialogTitle>
        <DialogContent>
          {editingSummary && (
            <Box sx={{ mt: 2 }}>
              <TextField
                fullWidth
                label="Headline"
                value={editingSummary.headline || ""}
                onChange={(e) =>
                  handleEditFieldChange("headline", e.target.value)
                }
                margin="normal"
              />

              <TextField
                fullWidth
                label="Core Skills (comma-separated)"
                value={editingSummary.coreSkills?.join(", ") || ""}
                onChange={(e) =>
                  handleEditFieldChange(
                    "coreSkills",
                    e.target.value.split(", ").filter(Boolean)
                  )
                }
                margin="normal"
                helperText="Separate skills with commas"
              />

              <TextField
                fullWidth
                label="Key Highlights (one per line)"
                value={editingSummary.highlights?.join("\n") || ""}
                onChange={(e) =>
                  handleEditFieldChange(
                    "highlights",
                    e.target.value.split("\n").filter(Boolean)
                  )
                }
                margin="normal"
                multiline
                rows={4}
                helperText="One highlight per line"
              />

              <Typography
                variant="subtitle1"
                sx={{ mt: 3, mb: 1 }}
                fontWeight="bold"
              >
                Recent Experience
              </Typography>
              {editingSummary.recentCompanies?.map(
                (exp: any, index: number) => (
                  <Box
                    key={index}
                    sx={{
                      mb: 2,
                      p: 2,
                      border: "1px solid #ddd",
                      borderRadius: 1,
                    }}
                  >
                    <TextField
                      fullWidth
                      label="Company Name"
                      value={exp.name || ""}
                      onChange={(e) => {
                        const updated = [...editingSummary.recentCompanies];
                        updated[index] = {
                          ...updated[index],
                          name: e.target.value,
                        };
                        handleEditFieldChange("recentCompanies", updated);
                      }}
                      margin="normal"
                    />
                    <TextField
                      fullWidth
                      label="Role"
                      value={exp.role || ""}
                      onChange={(e) => {
                        const updated = [...editingSummary.recentCompanies];
                        updated[index] = {
                          ...updated[index],
                          role: e.target.value,
                        };
                        handleEditFieldChange("recentCompanies", updated);
                      }}
                      margin="normal"
                    />
                    <TextField
                      fullWidth
                      label="Description"
                      value={exp.description || ""}
                      onChange={(e) => {
                        const updated = [...editingSummary.recentCompanies];
                        updated[index] = {
                          ...updated[index],
                          description: e.target.value,
                        };
                        handleEditFieldChange("recentCompanies", updated);
                      }}
                      margin="normal"
                      multiline
                      rows={3}
                      helperText="Brief description of your role and key achievements"
                    />
                    <Box sx={{ display: "flex", gap: 2 }}>
                      <TextField
                        label="From"
                        value={exp.from || ""}
                        onChange={(e) => {
                          const updated = [...editingSummary.recentCompanies];
                          updated[index] = {
                            ...updated[index],
                            from: e.target.value,
                          };
                          handleEditFieldChange("recentCompanies", updated);
                        }}
                        margin="normal"
                      />
                      <TextField
                        label="To"
                        value={exp.to || ""}
                        onChange={(e) => {
                          const updated = [...editingSummary.recentCompanies];
                          updated[index] = {
                            ...updated[index],
                            to: e.target.value,
                          };
                          handleEditFieldChange("recentCompanies", updated);
                        }}
                        margin="normal"
                      />
                    </Box>
                  </Box>
                )
              )}

              <Typography
                variant="subtitle1"
                sx={{ mt: 3, mb: 1 }}
                fontWeight="bold"
              >
                Proof Points
              </Typography>
              {editingSummary.proofPoints?.map((point: any, index: number) => (
                <Box key={index} sx={{ mb: 2, display: "flex", gap: 2 }}>
                  <TextField
                    label="Metric"
                    value={point.metric || ""}
                    onChange={(e) => {
                      const updated = [...editingSummary.proofPoints];
                      updated[index] = {
                        ...updated[index],
                        metric: e.target.value,
                      };
                      handleEditFieldChange("proofPoints", updated);
                    }}
                    margin="normal"
                  />
                  <TextField
                    label="Value"
                    value={point.value || ""}
                    onChange={(e) => {
                      const updated = [...editingSummary.proofPoints];
                      updated[index] = {
                        ...updated[index],
                        value: e.target.value,
                      };
                      handleEditFieldChange("proofPoints", updated);
                    }}
                    margin="normal"
                  />
                </Box>
              ))}

              <Typography
                variant="subtitle1"
                sx={{ mt: 3, mb: 1 }}
                fontWeight="bold"
              >
                Links
              </Typography>
              {editingSummary.links?.map((link: any, index: number) => (
                <Box key={index} sx={{ mb: 2, display: "flex", gap: 2 }}>
                  <TextField
                    label="Type"
                    value={link.type || ""}
                    onChange={(e) => {
                      const updated = [...editingSummary.links];
                      updated[index] = {
                        ...updated[index],
                        type: e.target.value,
                      };
                      handleEditFieldChange("links", updated);
                    }}
                    margin="normal"
                  />
                  <TextField
                    label="URL"
                    value={link.url || ""}
                    onChange={(e) => {
                      const updated = [...editingSummary.links];
                      updated[index] = {
                        ...updated[index],
                        url: e.target.value,
                      };
                      handleEditFieldChange("links", updated);
                    }}
                    margin="normal"
                    fullWidth
                  />
                </Box>
              ))}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleSaveEdit} variant="contained">
            Save Changes
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
