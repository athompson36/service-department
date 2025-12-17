/**
 * Service Control Routes
 * 
 * Allows admin to control backend service (restart, stop, status)
 * NOTE: Requires Docker socket access or SSH access to host
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { exec } from 'child_process';
import { promisify } from 'util';
import { checkDatabaseHealth } from '../services/healthMonitoringService';

const execAsync = promisify(exec);

export const serviceControlRouter = Router();

// Apply authentication (no rate limiting)
serviceControlRouter.use(authenticateApiKey);
serviceControlRouter.use(requireAdmin);

/**
 * GET /api/service/status
 * Get backend service status
 */
serviceControlRouter.get('/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    // Check if container is running
    let containerStatus = 'unknown';
    let containerId = null;
    let uptime = null;
    let version = '1.0.0';

    try {
      // Try to get container info
      const { stdout: containerInfo } = await execAsync(
        'docker ps --filter "name=service-department-backend" --format "{{.Status}}|{{.ID}}"'
      );
      
      if (containerInfo.trim()) {
        const [status, id] = containerInfo.trim().split('|');
        containerStatus = status.toLowerCase().includes('up') ? 'running' : 'stopped';
        containerId = id;
        
        // Get uptime
        if (containerStatus === 'running') {
          try {
            const { stdout: uptimeInfo } = await execAsync(
              `docker inspect --format='{{.State.StartedAt}}' ${id}`
            );
            if (uptimeInfo) {
              const startTime = new Date(uptimeInfo.trim());
              const now = new Date();
              const diffMs = now.getTime() - startTime.getTime();
              const hours = Math.floor(diffMs / (1000 * 60 * 60));
              const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
              uptime = `${hours}h ${minutes}m`;
            }
          } catch {
            // Ignore uptime errors
          }
        }
      } else {
        containerStatus = 'stopped';
      }
    } catch (error) {
      // Docker command failed - might not have access
      console.warn('Could not check Docker container status:', error);
      // Fall back to health check
      try {
        const dbHealth = await checkDatabaseHealth();
        containerStatus = dbHealth.status === 'down' ? 'stopped' : 'running';
      } catch {
        containerStatus = 'unknown';
      }
    }

    // Check if service is healthy (can respond to requests)
    let healthy = false;
    try {
      const dbHealth = await checkDatabaseHealth();
      healthy = dbHealth.status === 'healthy' || dbHealth.status === 'degraded';
    } catch {
      healthy = false;
    }

    res.json({
      data: {
        status: containerStatus,
        healthy,
        uptime,
        version,
        containerId,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error('Error getting service status:', error);
    res.status(500).json({
      error: {
        code: 'SERVICE_STATUS_ERROR',
        message: error.message || 'Failed to get service status',
      },
    });
  }
});

/**
 * POST /api/service/restart
 * Restart the backend service
 */
serviceControlRouter.post('/restart', async (req: AuthenticatedRequest, res: Response) => {
  try {
    // Try to restart via docker-compose
    let result = { success: false, message: '', method: '' };

    try {
      // Method 1: docker-compose restart (preferred)
      // Try to find docker-compose.yml in common locations
      const projectPaths = [
        process.env.PROJECT_ROOT || '/app',
        '/home/andrew/the-service-department-app',
        '/Users/andrew/Documents/fs-tech/the-service-department-app',
        process.cwd(),
      ];
      
      let restartCommand = 'docker restart service-department-backend';
      for (const projectPath of projectPaths) {
        try {
          const { stdout: checkOutput } = await execAsync(`test -f ${projectPath}/docker-compose.yml && echo "exists"`);
          if (checkOutput.trim() === 'exists') {
            restartCommand = `cd ${projectPath} && docker-compose restart backend`;
            break;
          }
        } catch {
          continue;
        }
      }
      
      const { stdout, stderr } = await execAsync(`${restartCommand} 2>&1`);
      
      result = {
        success: true,
        message: 'Backend service restart initiated',
        method: 'docker-compose',
        output: stdout,
      };
    } catch (error: any) {
      // Method 2: docker restart (fallback)
      try {
        const { stdout } = await execAsync('docker restart service-department-backend');
        result = {
          success: true,
          message: 'Backend service restart initiated',
          method: 'docker',
          output: stdout,
        };
      } catch (dockerError: any) {
        result = {
          success: false,
          message: 'Could not restart service. Docker access may be restricted.',
          method: 'none',
          error: dockerError.message,
        };
      }
    }

    res.json({
      data: result,
    });
  } catch (error: any) {
    console.error('Error restarting service:', error);
    res.status(500).json({
      error: {
        code: 'SERVICE_RESTART_ERROR',
        message: error.message || 'Failed to restart service',
      },
    });
  }
});

/**
 * POST /api/service/stop
 * Stop the backend service
 */
serviceControlRouter.post('/stop', async (req: AuthenticatedRequest, res: Response) => {
  try {
    let result = { success: false, message: '', method: '' };

    try {
      // Try docker stop
      const { stdout } = await execAsync('docker stop service-department-backend');
      result = {
        success: true,
        message: 'Backend service stopped',
        method: 'docker',
        output: stdout,
      };
    } catch (error: any) {
      result = {
        success: false,
        message: 'Could not stop service. Docker access may be restricted.',
        method: 'none',
        error: error.message,
      };
    }

    res.json({
      data: result,
    });
  } catch (error: any) {
    console.error('Error stopping service:', error);
    res.status(500).json({
      error: {
        code: 'SERVICE_STOP_ERROR',
        message: error.message || 'Failed to stop service',
      },
    });
  }
});

/**
 * GET /api/service/processes
 * Get all server processes (Docker containers, system processes)
 */
serviceControlRouter.get('/processes', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const processes = [];

    // Get Docker containers
    try {
      const { stdout: containers } = await execAsync(
        'docker ps -a --format "{{.ID}}|{{.Names}}|{{.Status}}|{{.Image}}|{{.Ports}}"'
      );
      
      if (containers.trim()) {
        const lines = containers.trim().split('\n');
        for (const line of lines) {
          const [id, name, status, image, ports] = line.split('|');
          processes.push({
            type: 'docker',
            id: id.substring(0, 12),
            name,
            status: status.toLowerCase().includes('up') ? 'running' : 'stopped',
            image,
            ports: ports || 'N/A',
            fullId: id,
          });
        }
      }
    } catch (error) {
      console.warn('Could not get Docker containers:', error);
    }

    // Get system processes (Node.js processes related to the service)
    try {
      const { stdout: nodeProcesses } = await execAsync(
        'ps aux | grep -E "node|npm|ts-node" | grep -v grep || true'
      );
      
      if (nodeProcesses.trim()) {
        const lines = nodeProcesses.trim().split('\n');
        for (const line of lines) {
          const parts = line.trim().split(/\s+/);
          if (parts.length >= 11) {
            processes.push({
              type: 'process',
              pid: parts[1],
              cpu: parts[2],
              mem: parts[3],
              command: parts.slice(10).join(' ').substring(0, 100),
            });
          }
        }
      }
    } catch (error) {
      console.warn('Could not get system processes:', error);
    }

    res.json({
      data: {
        processes,
        summary: {
          total: processes.length,
          docker: processes.filter(p => p.type === 'docker').length,
          running: processes.filter(p => p.status === 'running').length,
          stopped: processes.filter(p => p.status === 'stopped').length,
        },
      },
    });
  } catch (error: any) {
    console.error('Error getting processes:', error);
    res.status(500).json({
      error: {
        code: 'PROCESS_ERROR',
        message: error.message || 'Failed to get processes',
      },
    });
  }
});

/**
 * POST /api/service/fix
 * Fix the backend service (restart + health checks)
 */
serviceControlRouter.post('/fix', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const steps = [];
    
    // Step 1: Restart service
    try {
      // Try to find docker-compose.yml in common locations
      const projectPaths = [
        process.env.PROJECT_ROOT || '/app',
        '/home/andrew/the-service-department-app',
        '/Users/andrew/Documents/fs-tech/the-service-department-app',
        process.cwd(),
      ];
      
      let restartCommand = 'docker restart service-department-backend';
      for (const projectPath of projectPaths) {
        try {
          const { stdout: checkOutput } = await execAsync(`test -f ${projectPath}/docker-compose.yml && echo "exists"`);
          if (checkOutput.trim() === 'exists') {
            restartCommand = `cd ${projectPath} && docker-compose restart backend`;
            break;
          }
        } catch {
          continue;
        }
      }
      
      await execAsync(`${restartCommand} 2>&1`);
      steps.push({ step: 'restart', success: true, message: 'Service restarted' });
    } catch (error: any) {
      steps.push({ step: 'restart', success: false, message: error.message });
    }

    // Step 2: Wait for startup
    await new Promise(resolve => setTimeout(resolve, 5000));
    steps.push({ step: 'wait', success: true, message: 'Waited for startup' });

    // Step 3: Check health
    let healthStatus = 'unknown';
    try {
      const dbHealth = await checkDatabaseHealth();
      healthStatus = dbHealth.status;
      steps.push({ step: 'health_check', success: true, message: `Database status: ${dbHealth.status}` });
    } catch (error: any) {
      steps.push({ step: 'health_check', success: false, message: error.message });
    }

    res.json({
      data: {
        success: steps.every(s => s.success),
        steps,
        healthStatus,
        message: 'Fix operation completed',
      },
    });
  } catch (error: any) {
    console.error('Error fixing service:', error);
    res.status(500).json({
      error: {
        code: 'SERVICE_FIX_ERROR',
        message: error.message || 'Failed to fix service',
      },
    });
  }
});

