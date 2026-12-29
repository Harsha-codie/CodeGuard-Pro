'use client';

import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';

const RepoHealContext = createContext(null);

const STORAGE_KEY = 'repo_heal_session_state';

export function RepoHealProvider({ children }) {
  const [repoUrl, setRepoUrl] = useState('');
  const [teamName, setTeamName] = useState('');
  const [leaderName, setLeaderName] = useState('');

  const [isRunning, setIsRunning] = useState(false);
  const [currentStage, setCurrentStage] = useState('');
  const [progressLogs, setProgressLogs] = useState([]);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  const abortControllerRef = useRef(null);

  // Load saved state from sessionStorage on mount (if available)
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.repoUrl) setRepoUrl(parsed.repoUrl);
        if (parsed.teamName) setTeamName(parsed.teamName);
        if (parsed.leaderName) setLeaderName(parsed.leaderName);
        if (parsed.results) setResults(parsed.results);
        if (Array.isArray(parsed.progressLogs) && parsed.progressLogs.length > 0) {
          setProgressLogs(parsed.progressLogs);
        }
        if (parsed.currentStage) setCurrentStage(parsed.currentStage);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  // Save state to sessionStorage when results or inputs change
  useEffect(() => {
    if (!isRunning && (results || repoUrl || teamName || leaderName)) {
      try {
        sessionStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            repoUrl,
            teamName,
            leaderName,
            results,
            progressLogs: progressLogs.slice(-150),
            currentStage,
          })
        );
      } catch {
        // Ignore storage write errors (e.g. quota)
      }
    }
  }, [isRunning, results, repoUrl, teamName, leaderName, progressLogs, currentStage]);

  const cancelHeal = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsRunning(false);
    setCurrentStage('Cancelled');
    setProgressLogs((prev) => [
      ...prev,
      {
        time: new Date().toLocaleTimeString(),
        stage: 'cancelled',
        message: 'Repo healing process was cancelled by the user.',
      },
    ]);
  }, []);

  const resetHeal = useCallback(() => {
    cancelHeal();
    setResults(null);
    setError(null);
    setProgressLogs([]);
    setCurrentStage('');
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, [cancelHeal]);

  const startHeal = useCallback(async (overrides = {}) => {
    const targetRepoUrl = overrides.repoUrl !== undefined ? overrides.repoUrl : repoUrl;
    const targetTeamName = overrides.teamName !== undefined ? overrides.teamName : teamName;
    const targetLeaderName = overrides.leaderName !== undefined ? overrides.leaderName : leaderName;

    if (!targetRepoUrl || !targetTeamName || !targetLeaderName) {
      setError('Please fill in all required fields.');
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsRunning(true);
    setError(null);
    setResults(null);
    setProgressLogs([]);
    setCurrentStage('Starting agent...');

    try {
      const response = await fetch('/api/repo-heal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repo_url: targetRepoUrl,
          team_name: targetTeamName,
          leader_name: targetLeaderName,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errMessage = 'Failed to start healing agent.';
        try {
          const errData = await response.json();
          if (errData?.error) errMessage = errData.error;
        } catch {
          // Response was not JSON
        }
        throw new Error(errMessage);
      }

      if (!response.body) {
        throw new Error('Healing agent returned an empty event stream.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const handleEvent = (event) => {
        if (!event || !event.stage) return;

        if (event.stage === 'result') {
          setResults(event.results);
          setCurrentStage('Complete');
          setProgressLogs((prev) => [
            ...prev,
            {
              time: new Date().toLocaleTimeString(),
              stage: 'complete',
              message: `Pipeline complete: ${event.results?.total_fixes_applied || 0} fixes applied (CI: ${event.results?.final_ci_status || 'PENDING'})`,
            },
          ]);
        } else if (event.stage === 'error') {
          setError(event.message || 'Healing pipeline failed.');
          if (event.results) setResults(event.results);
          setCurrentStage('Error');
          setProgressLogs((prev) => [
            ...prev,
            {
              time: new Date().toLocaleTimeString(),
              stage: 'error',
              message: `Pipeline halted: ${event.message || 'Unknown error'}`,
            },
          ]);
        } else {
          setCurrentStage(event.stage);
          setProgressLogs((prev) => [
            ...prev,
            {
              time: new Date(event.timestamp || Date.now()).toLocaleTimeString(),
              stage: event.stage,
              message: event.message || '',
              details: event.diagnostics || event.summary || null,
            },
          ]);
        }
      };

      const processSseBlock = (block) => {
        const dataLine = block.split(/\r?\n/).find((line) => line.startsWith('data: '));
        if (!dataLine) return;
        try {
          handleEvent(JSON.parse(dataLine.substring(6)));
        } catch {
          setProgressLogs((prev) => [
            ...prev,
            {
              time: new Date().toLocaleTimeString(),
              stage: 'stream',
              message: 'Received a malformed progress event; continuing with live log.',
            },
          ]);
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() || '';
        blocks.forEach(processSseBlock);
      }

      buffer += decoder.decode();
      if (buffer.trim()) processSseBlock(buffer);
    } catch (err) {
      if (err.name === 'AbortError') {
        console.log('[RepoHealContext] Healing stream aborted by user');
        return;
      }
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setIsRunning(false);
      abortControllerRef.current = null;
    }
  }, [repoUrl, teamName, leaderName]);

  const value = {
    repoUrl,
    setRepoUrl,
    teamName,
    setTeamName,
    leaderName,
    setLeaderName,
    isRunning,
    currentStage,
    progressLogs,
    setProgressLogs,
    results,
    setResults,
    error,
    setError,
    startHeal,
    cancelHeal,
    resetHeal,
  };

  return (
    <RepoHealContext.Provider value={value}>
      {children}
    </RepoHealContext.Provider>
  );
}

export function useRepoHeal() {
  const context = useContext(RepoHealContext);
  if (!context) {
    throw new Error('useRepoHeal must be used within a RepoHealProvider');
  }
  return context;
}
