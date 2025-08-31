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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Alert,
  LinearProgress,
} from "@mui/material";
import { Delete, Add } from "@mui/icons-material";

interface Credential {
  id: string;
  provider: string;
  createdAt: string;
}

export default function CredentialsPage() {
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(true);
  const [addDialog, setAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [provider, setProvider] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [alert, setAlert] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    loadCredentials();
  }, []);

  const loadCredentials = async () => {
    try {
      const response = await fetch("/api/credentials");
      const data = await response.json();
      setCredentials(data.credentials || []);
    } catch (error) {
      setAlert({ type: "error", message: "Failed to load credentials" });
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!provider || !apiKey) {
      setAlert({
        type: "error",
        message: "Please select a provider and enter an API key",
      });
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/credentials", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ provider, apiKey }),
      });

      if (response.ok) {
        setAlert({ type: "success", message: "API key saved successfully" });
        setAddDialog(false);
        setProvider("");
        setApiKey("");
        loadCredentials();
      } else {
        const error = await response.json();
        setAlert({
          type: "error",
          message: error.error || "Failed to save API key",
        });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Failed to save API key" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (providerToDelete: string) => {
    if (
      !confirm(
        `Are you sure you want to delete the ${providerToDelete} API key?`
      )
    ) {
      return;
    }

    try {
      const response = await fetch("/api/credentials", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ provider: providerToDelete }),
      });

      if (response.ok) {
        setAlert({ type: "success", message: "API key deleted successfully" });
        loadCredentials();
      } else {
        const error = await response.json();
        setAlert({
          type: "error",
          message: error.error || "Failed to delete API key",
        });
      }
    } catch (error) {
      setAlert({ type: "error", message: "Failed to delete API key" });
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getProviderDisplayName = (provider: string) => {
    switch (provider) {
      case "openai":
        return "OpenAI";
      case "gmail":
        return "Gmail";
      default:
        return provider;
    }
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
        <Typography variant="h4">API Keys</Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setAddDialog(true)}
        >
          Add API Key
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
          <Typography variant="h6" gutterBottom>
            Configured API Keys
          </Typography>

          {credentials.length === 0 ? (
            <Typography color="text.secondary">
              No API keys configured yet. Add your OpenAI API key to get
              started.
            </Typography>
          ) : (
            <List>
              {credentials.map((credential) => (
                <ListItem key={credential.id} divider>
                  <ListItemText
                    primary={getProviderDisplayName(credential.provider)}
                    secondary={`Added: ${formatDate(credential.createdAt)}`}
                  />
                  <ListItemSecondaryAction>
                    <IconButton
                      edge="end"
                      onClick={() => handleDelete(credential.provider)}
                      color="error"
                    >
                      <Delete />
                    </IconButton>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          )}
        </CardContent>
      </Card>

      <Box mt={3}>
        <Alert severity="info">
          <Typography variant="body2">
            <strong>OpenAI API Key:</strong> Required for generating resume
            summaries and email content. Get your API key from{" "}
            <a
              href="https://platform.openai.com/api-keys"
              target="_blank"
              rel="noopener noreferrer"
            >
              OpenAI Platform
            </a>
          </Typography>
        </Alert>
      </Box>

      {/* Add Dialog */}
      <Dialog
        open={addDialog}
        onClose={() => setAddDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Add API Key</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>Provider</InputLabel>
              <Select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                label="Provider"
              >
                <MenuItem value="openai">OpenAI</MenuItem>
                <MenuItem value="gmail">Gmail (OAuth)</MenuItem>
              </Select>
            </FormControl>

            <TextField
              fullWidth
              label="API Key"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                provider === "openai" ? "sk-..." : "Enter your API key"
              }
              helperText={
                provider === "openai"
                  ? "Enter your OpenAI API key (starts with sk-)"
                  : provider === "gmail"
                  ? "Gmail integration uses OAuth (coming soon)"
                  : "Select a provider first"
              }
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddDialog(false)}>Cancel</Button>
          <Button
            onClick={handleAdd}
            variant="contained"
            disabled={saving || !provider || !apiKey}
          >
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
