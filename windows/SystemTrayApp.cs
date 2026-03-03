using System;
using System.Windows.Forms;
using System.Diagnostics;

namespace OpenClawScreenControl
{
    public class SystemTrayApp : Form
    {
        private NotifyIcon notifyIcon;
        private ContextMenuStrip contextMenu;
        private ScreenCapture screenCapture;
        private OpenClawGateway gateway;
        private bool isStreaming = false;
        
        public SystemTrayApp()
        {
            // Initialize components
            gateway = new OpenClawGateway();
            screenCapture = new ScreenCapture(gateway);
            
            // Setup system tray
            notifyIcon = new NotifyIcon();
            notifyIcon.Icon = SystemIcons.Application;
            notifyIcon.Text = "OpenClaw Screen Control";
            
            // Setup context menu
            contextMenu = new ContextMenuStrip();
            
            var statusItem = new ToolStripMenuItem
            {
                Text = "🔴 Offline",
                Enabled = false
            };
            contextMenu.Items.Add(statusItem);
            
            contextMenu.Items.Add(new ToolStripSeparator());
            
            var toggleItem = new ToolStripMenuItem
            {
                Text = "Start Streaming",
                Name = "toggleStreaming"
            };
            toggleItem.Click += (s, e) => ToggleStreaming();
            contextMenu.Items.Add(toggleItem);
            
            var settingsItem = new ToolStripMenuItem
            {
                Text = "Settings"
            };
            settingsItem.Click += (s, e) => ShowSettings();
            contextMenu.Items.Add(settingsItem);
            
            contextMenu.Items.Add(new ToolStripSeparator());
            
            var aboutItem = new ToolStripMenuItem
            {
                Text = "About OpenClaw Screen Control"
            };
            aboutItem.Click += (s, e) => ShowAbout();
            contextMenu.Items.Add(aboutItem);
            
            var quitItem = new ToolStripMenuItem
            {
                Text = "Quit"
            };
            quitItem.Click += (s, e) => Quit();
            contextMenu.Items.Add(quitItem);
            
            notifyIcon.ContextMenuStrip = contextMenu;
            notifyIcon.DoubleClick += (s, e) => ToggleStreaming();
            
            this.FormBorderStyle = FormBorderStyle.None;
            this.ShowInTaskbar = false;
            this.Opacity = 0;
            this.Size = new System.Drawing.Size(1, 1);
        }
        
        public void Run()
        {
            notifyIcon.Visible = true;
            
            // Authenticate with OpenClaw
            gateway.Authenticate((success) =>
            {
                if (success)
                {
                    Console.WriteLine("✅ Connected to OpenClaw");
                    this.Invoke((Action)(() =>
                    {
                        var statusItem = contextMenu.Items[0] as ToolStripMenuItem;
                        statusItem.Text = "🟢 Ready";
                    }));
                }
                else
                {
                    Console.WriteLine("❌ Failed to authenticate with OpenClaw");
                }
            });
            
            Application.Run(this);
        }
        
        private void ToggleStreaming()
        {
            if (isStreaming)
            {
                screenCapture.StopStreaming();
                isStreaming = false;
                
                var toggleItem = contextMenu.Items["toggleStreaming"] as ToolStripMenuItem;
                toggleItem.Text = "Start Streaming";
                
                Console.WriteLine("🔴 Streaming stopped");
            }
            else
            {
                screenCapture.StartStreaming();
                isStreaming = true;
                
                var toggleItem = contextMenu.Items["toggleStreaming"] as ToolStripMenuItem;
                toggleItem.Text = "Stop Streaming";
                
                Console.WriteLine("🟢 Streaming started");
            }
        }
        
        private void ShowSettings()
        {
            MessageBox.Show(
                "Settings dialog coming soon.",
                "Settings",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information
            );
        }
        
        private void ShowAbout()
        {
            MessageBox.Show(
                "OpenClaw Screen Control v1.0.0\n\n" +
                "Privacy-first screen sharing for OpenClaw.\n" +
                "End-to-end encrypted, no cloud storage.",
                "About",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information
            );
        }
        
        private void Quit()
        {
            screenCapture.StopStreaming();
            notifyIcon.Visible = false;
            Application.Exit();
        }
    }
}
