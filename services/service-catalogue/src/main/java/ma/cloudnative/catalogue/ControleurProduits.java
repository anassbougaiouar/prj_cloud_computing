package ma.cloudnative.catalogue;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
@RestController @RequestMapping("/api/products")
public class ControleurProduits {
 private final Map<Long,Product> products=new ConcurrentHashMap<>(); private final AtomicLong ids=new AtomicLong();
 public ControleurProduits(){ create(new ProductInput("Clavier mécanique",79.90,"Périphériques")); create(new ProductInput("Écran 27 pouces",229.00,"Écrans")); }
 @GetMapping public Collection<Product> all(){ return products.values().stream().sorted(Comparator.comparing(Product::id)).toList(); }
 @GetMapping("/{id}") public Product one(@PathVariable("id") long id){ var p=products.get(id); if(p==null)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Produit introuvable"); return p; }
 @PostMapping @ResponseStatus(HttpStatus.CREATED) public Product create(@Valid @RequestBody ProductInput in){ var p=new Product(ids.incrementAndGet(),in.name(),in.price(),in.category()); products.put(p.id(),p); return p; }
 public record Product(long id,String name,double price,String category){}
 public record ProductInput(@NotBlank String name,@PositiveOrZero double price,@NotBlank String category){}
}
