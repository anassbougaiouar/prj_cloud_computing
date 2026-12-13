package ma.cloudnative.gateway;
import org.springframework.cloud.gateway.filter.ratelimit.KeyResolver; import org.springframework.context.annotation.Bean; import org.springframework.context.annotation.Configuration; import reactor.core.publisher.Mono;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
@Configuration public class RateLimitConfig {
 @Bean KeyResolver authenticatedUserKeyResolver(){return exchange->exchange.getPrincipal().flatMap(p->{
  if(p instanceof JwtAuthenticationToken jwt){
   return Mono.justOrEmpty(jwt.getToken().getSubject())
    .switchIfEmpty(Mono.justOrEmpty(jwt.getToken().getClaimAsString("preferred_username")));
  }
  return Mono.justOrEmpty(p.getName());
 }).filter(key->!key.isBlank()).defaultIfEmpty("anonymous");}
}
