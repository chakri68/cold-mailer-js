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
  Tabs,
  Tab,
  Grid,
} from "@mui/material";
import {
  Add,
  Search,
  Edit,
  Delete,
  Preview,
  MoreVert,
  Code,
  Visibility,
  Info,
} from "@mui/icons-material";

interface Template {
  id: string;
  name: string;
  bodyHbs: string;
  outputSchema?: string;
  helpers?: string;
  createdAt: string;
}

interface TemplateDialogProps {
  open: boolean;
  template?: Template;
  onClose: () => void;
  onSave: (template: any) => void;
}

function TemplateDialog({
  open,
  template,
  onClose,
  onSave,
}: TemplateDialogProps) {
  const [formData, setFormData] = useState({
    name: "",
    bodyHbs: "",
    outputSchema: "",
    helpers: "",
  });
  const [tab, setTab] = useState(0);
  const [preview, setPreview] = useState("");
  const [previewContext, setPreviewContext] = useState(
    '{\n  "name": "John Doe",\n  "company": "Example Corp"\n}'
  );
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    if (template) {
      setFormData({
        name: template.name,
        bodyHbs: template.bodyHbs,
        outputSchema: template.outputSchema || "",
        helpers: template.helpers || "",
      });
    } else {
      setFormData({
        name: "",
        bodyHbs: "",
        outputSchema: "",
        helpers: "",
      });
    }
    setTab(0);
    setPreview("");
  }, [template, open]);

  const handleSubmit = () => {
    const data: any = {
      name: formData.name,
      bodyHbs: formData.bodyHbs,
    };

    if (formData.outputSchema.trim()) {
      data.outputSchema = formData.outputSchema;
    }

    if (formData.helpers.trim()) {
      data.helpers = formData.helpers;
    }

    onSave(data);
  };

  const handlePreview = async () => {
    if (!formData.bodyHbs.trim()) return;

    setPreviewLoading(true);
    try {
      let context = {};
      try {
        context = JSON.parse(previewContext);
      } catch {
        // Use empty context if JSON is invalid
      }

      const response = await fetch("/api/templates/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bodyHbs: formData.bodyHbs,
          context,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setPreview(data.rendered);
      } else {
        setPreview(`Error: ${data.error}`);
      }
    } catch (error) {
      setPreview(`Error: Failed to preview template`);
    } finally {
      setPreviewLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{template ? "Edit Template" : "Add Template"}</DialogTitle>
      <DialogContent>
        <Box sx={{ mt: 2 }}>
          <TextField
            fullWidth
            label="Template Name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            sx={{ mb: 2 }}
          />

          <Tabs
            value={tab}
            onChange={(_, newValue) => setTab(newValue)}
            sx={{ mb: 2 }}
          >
            <Tab label="Template" icon={<Code />} />
            <Tab label="Preview" icon={<Visibility />} />
            <Tab label="Variables" icon={<Info />} />
          </Tabs>

          {tab === 0 && (
            <Box>
              <TextField
                fullWidth
                label="Handlebars Template"
                multiline
                rows={8}
                value={formData.bodyHbs}
                onChange={(e) =>
                  setFormData({ ...formData, bodyHbs: e.target.value })
                }
                placeholder="Enter your Handlebars template here..."
                required
                sx={{ mb: 2 }}
              />

              <Grid container spacing={2}>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    label="Output Schema (JSON)"
                    multiline
                    rows={4}
                    value={formData.outputSchema}
                    onChange={(e) =>
                      setFormData({ ...formData, outputSchema: e.target.value })
                    }
                    placeholder='{"subject": "string", "body": "string"}'
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    fullWidth
                    label="Custom Helpers (JSON)"
                    multiline
                    rows={4}
                    value={formData.helpers}
                    onChange={(e) =>
                      setFormData({ ...formData, helpers: e.target.value })
                    }
                    placeholder='{"myHelper": "function code"}'
                  />
                </Grid>
              </Grid>
            </Box>
          )}

          {tab === 1 && (
            <Box>
              <TextField
                fullWidth
                label="Preview Context (JSON)"
                multiline
                rows={3}
                value={previewContext}
                onChange={(e) => setPreviewContext(e.target.value)}
                sx={{ mb: 2 }}
              />

              <Button
                variant="outlined"
                onClick={handlePreview}
                disabled={previewLoading || !formData.bodyHbs.trim()}
                sx={{ mb: 2 }}
              >
                {previewLoading ? "Rendering..." : "Preview Template"}
              </Button>

              <TextField
                fullWidth
                label="Preview Output"
                multiline
                rows={8}
                value={preview}
                InputProps={{ readOnly: true }}
              />
            </Box>
          )}

          {tab === 2 && (
            <Box>
              <Typography variant="h6" gutterBottom>
                Available Template Variables
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Use these variables in your Handlebars templates with double
                curly braces: <code>{"{{variableName}}"}</code>
              </Typography>

              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Contact Information:
              </Typography>
              <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid size={4}>
                  <Chip
                    label="{{contact.firstName}}"
                    size="small"
                    variant="outlined"
                  />
                </Grid>
                <Grid size={4}>
                  <Chip
                    label="{{contact.lastName}}"
                    size="small"
                    variant="outlined"
                  />
                </Grid>
                <Grid size={4}>
                  <Chip
                    label="{{contact.email}}"
                    size="small"
                    variant="outlined"
                  />
                </Grid>
                <Grid size={4}>
                  <Chip
                    label="{{contact.company}}"
                    size="small"
                    variant="outlined"
                  />
                </Grid>
                <Grid size={4}>
                  <Chip
                    label="{{contact.title}}"
                    size="small"
                    variant="outlined"
                  />
                </Grid>
                <Grid size={4}>
                  <Chip
                    label="{{contact.linkedinUrl}}"
                    size="small"
                    variant="outlined"
                  />
                </Grid>
              </Grid>

              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Resume Summary:
              </Typography>
              <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid size={6}>
                  <Chip
                    label="{{resume.headline}}"
                    size="small"
                    variant="outlined"
                  />
                </Grid>
                <Grid size={6}>
                  <Chip
                    label="{{resume.coreSkills}}"
                    size="small"
                    variant="outlined"
                  />
                </Grid>
              </Grid>

              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Recent Experience (Arrays):
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Use <code>{"{{#each}}"}</code> loops for arrays:
              </Typography>
              <Box sx={{ mb: 3, p: 2, bgcolor: "grey.50", borderRadius: 1 }}>
                <Typography
                  variant="body2"
                  component="pre"
                  sx={{ fontFamily: "monospace" }}
                >
                  {`{{#each resume.recentCompanies}}
  Company: {{name}}
  Role: {{role}}
  Period: {{from}} - {{to}}
  Description: {{description}}
{{/each}}`}
                </Typography>
              </Box>

              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Highlights & Achievements:
              </Typography>
              <Box sx={{ mb: 3, p: 2, bgcolor: "grey.50", borderRadius: 1 }}>
                <Typography
                  variant="body2"
                  component="pre"
                  sx={{ fontFamily: "monospace" }}
                >
                  {`{{#each resume.highlights}}
  • {{this}}
{{/each}}

{{#each resume.proofPoints}}
  {{metric}}: {{value}}
{{/each}}`}
                </Typography>
              </Box>

              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Professional Links:
              </Typography>
              <Box sx={{ mb: 3, p: 2, bgcolor: "grey.50", borderRadius: 1 }}>
                <Typography
                  variant="body2"
                  component="pre"
                  sx={{ fontFamily: "monospace" }}
                >
                  {`{{#each resume.links}}
  {{type}}: {{url}}
{{/each}}`}
                </Typography>
              </Box>

              <Typography variant="subtitle1" gutterBottom fontWeight="bold">
                Example Template:
              </Typography>
              <Box sx={{ p: 2, bgcolor: "grey.50", borderRadius: 1 }}>
                <Typography
                  variant="body2"
                  component="pre"
                  sx={{ fontFamily: "monospace" }}
                >
                  {`Subject: {{contact.firstName}}, let's discuss {{resume.headline}}

Hi {{contact.firstName}},

I noticed your work at {{contact.company}} as {{contact.title}}. 
Your background caught my attention, especially given my experience in:

{{#each resume.coreSkills}}
• {{this}}
{{/each}}

I've recently worked at:
{{#each resume.recentCompanies}}
{{name}} as {{role}} ({{from}} - {{to}})
{{/each}}

Would you be open to a brief conversation?

Best regards`}
                </Typography>
              </Box>
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          disabled={!formData.name || !formData.bodyHbs}
        >
          {template ? "Update" : "Create"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalTemplates, setTotalTemplates] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [templateDialog, setTemplateDialog] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<
    Template | undefined
  >();
  const [alert, setAlert] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(
    null
  );

  useEffect(() => {
    loadTemplates();
  }, [page, rowsPerPage, searchTerm]);

  const loadTemplates = async () => {
    try {
      const params = new URLSearchParams({
        page: String(page + 1),
        limit: String(rowsPerPage),
        search: searchTerm,
      });

      const response = await fetch(`/api/templates?${params}`);
      const data = await response.json();

      setTemplates(data.templates || []);
      setTotalTemplates(data.pagination?.total || 0);
    } catch (error) {
      setAlert({ type: "error", message: "Failed to load templates" });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTemplate = async (templateData: any) => {
    try {
      const isEditing = !!editingTemplate;
      const url = isEditing
        ? `/api/templates/${editingTemplate.id}`
        : "/api/templates";
      const method = isEditing ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(templateData),
      });

      if (response.ok) {
        setAlert({
          type: "success",
          message: `Template ${isEditing ? "updated" : "created"} successfully`,
        });
        setTemplateDialog(false);
        setEditingTemplate(undefined);
        loadTemplates();
      } else {
        const error = await response.json();
        setAlert({
          type: "error",
          message: error.error || "Failed to save template",
        });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Failed to save template" });
    }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!confirm("Are you sure you want to delete this template?")) {
      return;
    }

    try {
      const response = await fetch(`/api/templates/${templateId}`, {
        method: "DELETE",
      });

      if (response.ok) {
        setAlert({ type: "success", message: "Template deleted successfully" });
        loadTemplates();
      } else {
        const error = await response.json();
        setAlert({
          type: "error",
          message: error.error || "Failed to delete template",
        });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Failed to delete template" });
    }

    setAnchorEl(null);
    setSelectedTemplate(null);
  };

  const handleMenuClick = (
    event: React.MouseEvent<HTMLElement>,
    template: Template
  ) => {
    setAnchorEl(event.currentTarget);
    setSelectedTemplate(template);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedTemplate(null);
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
        <Typography variant="h4">Templates</Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setTemplateDialog(true)}
        >
          Add Template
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
          <Box mb={2}>
            <TextField
              fullWidth
              placeholder="Search templates..."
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
                  <TableCell>Template Preview</TableCell>
                  <TableCell>Schema</TableCell>
                  <TableCell>Created</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {templates.map((template) => (
                  <TableRow key={template.id}>
                    <TableCell>
                      <Typography variant="subtitle1" fontWeight="bold">
                        {template.name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography
                        variant="body2"
                        sx={{
                          fontFamily: "monospace",
                          maxWidth: 300,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {template.bodyHbs}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {template.outputSchema ? (
                        <Chip label="Has Schema" color="primary" size="small" />
                      ) : (
                        <Chip label="No Schema" color="default" size="small" />
                      )}
                    </TableCell>
                    <TableCell>
                      {new Date(template.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <IconButton
                        size="small"
                        onClick={(e) => handleMenuClick(e, template)}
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
            count={totalTemplates}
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

      {/* Template Dialog */}
      <TemplateDialog
        open={templateDialog}
        template={editingTemplate}
        onClose={() => {
          setTemplateDialog(false);
          setEditingTemplate(undefined);
        }}
        onSave={handleSaveTemplate}
      />

      {/* Template Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem
          onClick={() => {
            setEditingTemplate(selectedTemplate!);
            setTemplateDialog(true);
            handleMenuClose();
          }}
        >
          <Edit sx={{ mr: 1 }} /> Edit
        </MenuItem>
        <MenuItem onClick={() => handleDeleteTemplate(selectedTemplate!.id)}>
          <Delete sx={{ mr: 1 }} /> Delete
        </MenuItem>
      </Menu>
    </Box>
  );
}
