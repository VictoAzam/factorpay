Add-Type -AssemblyName System.Drawing

$source = @'
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class FactorPayIconGenerator
{
    public static void Generate(string outputPath, bool withBackground, float scale)
    {
        using (var bitmap = new Bitmap(1024, 1024, PixelFormat.Format32bppArgb))
        using (var graphics = Graphics.FromImage(bitmap))
        using (var pen = new Pen(Color.White, 30))
        using (var detailPen = new Pen(Color.White, 22))
        using (var wheelFill = new SolidBrush(withBackground ? Color.Black : Color.Transparent))
        {
            graphics.SmoothingMode = SmoothingMode.AntiAlias;
            graphics.Clear(withBackground ? Color.Black : Color.Transparent);
            graphics.TranslateTransform(512, 512);
            graphics.ScaleTransform(scale, scale);
            graphics.TranslateTransform(-512, -512);

            pen.StartCap = LineCap.Round;
            pen.EndCap = LineCap.Round;
            pen.LineJoin = LineJoin.Round;
            detailPen.StartCap = LineCap.Round;
            detailPen.EndCap = LineCap.Round;
            detailPen.LineJoin = LineJoin.Round;

            using (var body = new GraphicsPath())
            {
                body.StartFigure();
                body.AddLine(220, 620, 195, 614);
                body.AddBezier(195, 614, 178, 606, 184, 590, 199, 570);
                body.AddLine(267, 478, 282, 455);
                body.AddLine(282, 455, 325, 470);
                body.AddLine(325, 470, 492, 470);
                body.AddLine(492, 470, 510, 470);
                body.AddBezier(510, 470, 535, 470, 545, 425, 568, 425);
                body.AddLine(590, 425, 600, 425);
                body.AddBezier(600, 425, 622, 428, 626, 448, 609, 466);
                body.AddLine(576, 500, 559, 518);
                body.AddBezier(559, 518, 539, 541, 541, 566, 562, 580);
                body.AddBezier(562, 580, 588, 599, 624, 596, 645, 579);
                body.AddLine(645, 579, 691, 499);
                body.AddLine(691, 499, 656, 421);
                body.AddBezier(656, 421, 626, 421, 607, 403, 608, 379);
                body.AddBezier(608, 379, 609, 350, 633, 334, 662, 334);
                body.AddLine(662, 334, 694, 334);
                body.AddBezier(694, 334, 713, 334, 727, 345, 736, 364);
                body.AddLine(736, 364, 769, 431);
                body.AddLine(769, 431, 794, 431);
                body.AddLine(794, 431, 794, 514);
                body.AddBezier(794, 514, 835, 529, 858, 561, 862, 590);
                body.AddBezier(862, 590, 866, 613, 851, 632, 829, 632);
                graphics.DrawPath(pen, body);
            }

            using (var package = new GraphicsPath())
            {
                package.AddRectangle(new Rectangle(258, 264, 204, 194));
                graphics.DrawPath(pen, package);
            }

            graphics.DrawLine(detailPen, 279, 315, 438, 315);
            graphics.DrawLine(detailPen, 356, 315, 356, 359);
            graphics.DrawLine(pen, 777, 502, 744, 592);
            graphics.DrawLine(detailPen, 455, 458, 500, 458);

            graphics.CompositingMode = withBackground ? CompositingMode.SourceOver : CompositingMode.SourceCopy;
            graphics.FillEllipse(wheelFill, 222, 582, 156, 156);
            graphics.FillEllipse(wheelFill, 660, 582, 156, 156);
            graphics.CompositingMode = CompositingMode.SourceOver;
            graphics.DrawEllipse(pen, 222, 582, 156, 156);
            graphics.DrawEllipse(pen, 660, 582, 156, 156);

            bitmap.Save(outputPath, ImageFormat.Png);
        }
    }
}
'@

Add-Type -TypeDefinition $source -ReferencedAssemblies System.Drawing

$assetsPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\assets'))
[FactorPayIconGenerator]::Generate((Join-Path $assetsPath 'icon.png'), $true, 0.9)
[FactorPayIconGenerator]::Generate((Join-Path $assetsPath 'android-icon-foreground.png'), $false, 0.78)
[FactorPayIconGenerator]::Generate((Join-Path $assetsPath 'android-icon-monochrome.png'), $false, 0.78)
[FactorPayIconGenerator]::Generate((Join-Path $assetsPath 'favicon.png'), $true, 0.9)