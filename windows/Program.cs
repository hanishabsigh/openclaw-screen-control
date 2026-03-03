using System;
using System.Windows.Forms;

namespace OpenClawScreenControl
{
    static class Program
    {
        /// <summary>
        /// The main entry point for the application.
        /// </summary>
        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            
            try
            {
                var systemTray = new SystemTrayApp();
                systemTray.Run();
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    $"OpenClaw Screen Control failed to start: {ex.Message}",
                    "Startup Error",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }
    }
}
