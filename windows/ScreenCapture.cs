using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace OpenClawScreenControl
{
    public class ScreenCapture
    {
        private readonly OpenClawGateway gateway;
        private readonly EncryptionManager encryptionManager;
        private bool isCapturing = false;
        private CancellationTokenSource captureTokenSource;
        private Task captureTask;
        
        // Configuration
        private const double FrameRate = 2.0; // 2 FPS = 500ms per frame
        private const int JpegQuality = 80;
        
        public ScreenCapture(OpenClawGateway gateway)
        {
            this.gateway = gateway;
            this.encryptionManager = new EncryptionManager();
        }
        
        public void StartStreaming()
        {
            if (isCapturing)
                return;
            
            isCapturing = true;
            captureTokenSource = new CancellationTokenSource();
            
            captureTask = Task.Run(() => CaptureLoop(captureTokenSource.Token));
            
            Console.WriteLine("🟢 Screen capture started");
        }
        
        public void StopStreaming()
        {
            if (!isCapturing)
                return;
            
            isCapturing = false;
            captureTokenSource?.Cancel();
            
            try
            {
                captureTask?.Wait(1000);
            }
            catch { }
            
            Console.WriteLine("🔴 Screen capture stopped");
        }
        
        private void CaptureLoop(CancellationToken cancellationToken)
        {
            int frameInterval = (int)(1000.0 / FrameRate); // 500ms for 2 FPS
            
            while (!cancellationToken.IsCancellationRequested && isCapturing)
            {
                try
                {
                    CaptureFrame();
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"❌ Capture error: {ex.Message}");
                }
                
                Thread.Sleep(frameInterval);
            }
        }
        
        private void CaptureFrame()
        {
            try
            {
                // Get primary screen dimensions
                var bounds = Screen.PrimaryScreen.Bounds;
                
                // Capture screen to Bitmap
                using (var screenshot = new Bitmap(bounds.Width, bounds.Height))
                {
                    using (var graphics = Graphics.FromImage(screenshot))
                    {
                        graphics.CopyFromScreen(
                            bounds.Location,
                            Point.Empty,
                            bounds.Size,
                            CopyPixelOperation.SourceCopy
                        );
                    }
                    
                    // Convert to JPEG
                    byte[] jpegData = ConvertToJpeg(screenshot);
                    
                    if (jpegData != null && jpegData.Length > 0)
                    {
                        // Encrypt frame
                        var encryptedFrame = encryptionManager.EncryptFrame(jpegData);
                        
                        // Send to gateway
                        gateway.SendFrame(encryptedFrame, (success) =>
                        {
                            if (!success)
                            {
                                Console.WriteLine("⚠️  Failed to send frame");
                            }
                        });
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Frame capture error: {ex.Message}");
            }
        }
        
        private byte[] ConvertToJpeg(Bitmap bitmap)
        {
            try
            {
                var encoder = ImageCodecInfo.GetImageEncoders()
                    .FirstOrDefault(c => c.FormatID == ImageFormat.Jpeg.Guid);
                
                if (encoder == null)
                    return null;
                
                var encoderParams = new EncoderParameters(1);
                encoderParams.Param[0] = new EncoderParameter(Encoder.Quality, JpegQuality);
                
                using (var stream = new MemoryStream())
                {
                    bitmap.Save(stream, encoder, encoderParams);
                    return stream.ToArray();
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ JPEG conversion error: {ex.Message}");
                return null;
            }
        }
    }
}
