"use client";

import { useState } from "react";
import {
  AppBar,
  Toolbar,
  Typography,
  Container,
  Tabs,
  Tab,
  Box,
} from "@mui/material";
import ResumesPage from "./components/ResumesPage";
import CredentialsPage from "./components/CredentialsPage";
import ContactsPage from "./components/ContactsPage";
import TemplatesPage from "./components/TemplatesPage";
import CampaignsPage from "./components/CampaignsPage";

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

export default function Home() {
  const [tabValue, setTabValue] = useState(0);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  return (
    <>
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            Cold Mailer
          </Typography>
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ mt: 2 }}>
        <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
          <Tabs value={tabValue} onChange={handleTabChange}>
            <Tab label="Resumes" />
            <Tab label="API Keys" />
            <Tab label="Contacts" />
            <Tab label="Templates" />
            <Tab label="Campaigns" />
          </Tabs>
        </Box>

        <TabPanel value={tabValue} index={0}>
          <ResumesPage />
        </TabPanel>
        <TabPanel value={tabValue} index={1}>
          <CredentialsPage />
        </TabPanel>
        <TabPanel value={tabValue} index={2}>
          <ContactsPage />
        </TabPanel>
        <TabPanel value={tabValue} index={3}>
          <TemplatesPage />
        </TabPanel>
        <TabPanel value={tabValue} index={4}>
          <CampaignsPage />
        </TabPanel>
      </Container>
    </>
  );
}
