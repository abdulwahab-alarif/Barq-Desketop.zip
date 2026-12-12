import java.io.*;
import java.util.zip.*;
public class ZipRead {
    public static void main(String[] a) throws Exception {
        try (ZipInputStream z = new ZipInputStream(new BufferedInputStream(new FileInputStream(a[0])))) {
            ZipEntry e; long total = 0; int n = 0;
            while ((e = z.getNextEntry()) != null) {
                byte[] buf = new byte[65536]; int r; long sz = 0;
                while ((r = z.read(buf)) > 0) sz += r;
                System.out.println(e.getName() + "|" + sz); total += sz; n++;
            }
            System.out.println("TOTAL|" + n + "|" + total);
        }
    }
}
