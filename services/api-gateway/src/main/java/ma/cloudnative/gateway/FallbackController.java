package ma.cloudnative.gateway;
import org.springframework.http.HttpStatus; import org.springframework.web.bind.annotation.*; import org.springframework.web.server.ResponseStatusException; import java.util.Map;
@RestController public class FallbackController {
 @GetMapping("/fallback/orders") public Map<String,String> orders(){throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Le service de commandes est momentanément indisponible; réessayez plus tard.");}
 @GetMapping("/admin/demo") public Map<String,String> adminDemo(){return Map.of("message","Accès administrateur autorisé");}
}
