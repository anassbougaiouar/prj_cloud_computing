import java.net.HttpURLConnection;
import java.net.URL;

/** Minimal dependency-free HTTP readiness check used by the slim runtime images. */
public final class SondeSante {
    private SondeSante() { }
    public static void main(String[] args) throws Exception {
        if (args.length != 1) System.exit(2);
        HttpURLConnection connection = null;
        int status;
        try {
            connection = (HttpURLConnection) new URL(args[0]).openConnection();
            connection.setRequestMethod("GET");
            connection.setConnectTimeout(2000);
            connection.setReadTimeout(2000);
            status = connection.getResponseCode();
        } catch (Exception unavailable) {
            status = -1;
        } finally {
            if (connection != null) connection.disconnect();
        }
        if (status < 200 || status >= 300) System.exit(1);
    }
}
