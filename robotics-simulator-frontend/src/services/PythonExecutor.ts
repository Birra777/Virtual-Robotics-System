/**
 * Python Code Execution Service
 * Executes user Python code and translates to robot commands
 */

interface RobotCommand {
  type: 'forward' | 'backward' | 'turn_left' | 'turn_right' | 'stop' | 'wait';
  value?: number;
}

interface ExecutionContext {
  robotId: string;
  onCommand: (cmd: RobotCommand) => void;
  onOutput: (line: string) => void;
  onError: (error: string) => void;
  onComplete: () => void;
}

class PythonExecutor {
  private context: ExecutionContext | null = null;
  private isRunning: boolean = false;
  private stopRequested: boolean = false;

  async execute(code: string, context: ExecutionContext): Promise<void> {
    this.context = context;
    this.isRunning = true;
    this.stopRequested = false;

    try {
      await this.parseAndExecute(code);
      context.onComplete();
    } catch (error) {
      context.onError(error instanceof Error ? error.message : String(error));
    } finally {
      this.isRunning = false;
      this.context = null;
    }
  }

  stop(): void {
    this.stopRequested = true;
    if (this.context) {
      this.context.onCommand({ type: 'stop' });
    }
  }

  private async parseAndExecute(code: string): Promise<void> {
    if (!this.context) return;

    const lines = code.split('\n');
    const commands: RobotCommand[] = [];

    for (const line of lines) {
      if (this.stopRequested) break;

      const trimmed = line.trim();

      // Skip empty lines and comments
      if (!trimmed || trimmed.startsWith('#')) continue;

      // Parse print statements
      const printMatch = trimmed.match(/print\(['"](.*)['"\)]/);
      if (printMatch) {
        this.context.onOutput(printMatch[1]);
        continue;
      }

      // Parse robot commands
      const cmd = this.parseRobotCommand(trimmed);
      if (cmd) {
        commands.push(cmd);
      }
    }

    // Execute parsed commands
    await this.executeCommands(commands);
  }

  private parseRobotCommand(line: string): RobotCommand | null {
    // robot.forward(speed)
    let match = line.match(/robot\.forward\(([\d.]+)\)/);
    if (match) {
      return { type: 'forward', value: parseFloat(match[1]) };
    }

    // robot.backward(speed)
    match = line.match(/robot\.backward\(([\d.]+)\)/);
    if (match) {
      return { type: 'backward', value: parseFloat(match[1]) };
    }

    // robot.turn_left(degrees)
    match = line.match(/robot\.turn_left\(([\d.]+)\)/);
    if (match) {
      return { type: 'turn_left', value: parseFloat(match[1]) };
    }

    // robot.turn_right(degrees)
    match = line.match(/robot\.turn_right\(([\d.]+)\)/);
    if (match) {
      return { type: 'turn_right', value: parseFloat(match[1]) };
    }

    // robot.stop()
    if (line.match(/robot\.stop\(\)/)) {
      return { type: 'stop' };
    }

    // time.sleep(seconds)
    match = line.match(/time\.sleep\(([\d.]+)\)/);
    if (match) {
      return { type: 'wait', value: parseFloat(match[1]) };
    }

    return null;
  }

  private async executeCommands(commands: RobotCommand[]): Promise<void> {
    if (!this.context) return;

    for (const cmd of commands) {
      if (this.stopRequested) break;

      this.context.onCommand(cmd);

      // Wait if command includes duration
      if (cmd.type === 'wait' && cmd.value) {
        await this.sleep(cmd.value * 1000);
      } else if (cmd.type !== 'stop') {
        // Small delay between commands for visual feedback
        await this.sleep(100);
      }
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  isExecuting(): boolean {
    return this.isRunning;
  }
}

export const pythonExecutor = new PythonExecutor();
export type { RobotCommand, ExecutionContext };
