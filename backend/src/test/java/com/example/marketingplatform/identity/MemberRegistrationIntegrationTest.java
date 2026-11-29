package com.example.marketingplatform.identity;

import com.example.marketingplatform.AbstractPostgresIntegrationTest;
import com.example.marketingplatform.identity.domain.UserPrincipal;
import com.example.marketingplatform.identity.infrastructure.JwtTokenService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class MemberRegistrationIntegrationTest extends AbstractPostgresIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired JwtTokenService tokens;

    @Test
    void registrationCreatesOnlyMemberAndDuplicateEmailIsCaseInsensitive() throws Exception {
        Csrf csrf=csrf(); String email="new-member-"+UUID.randomUUID()+"@example.test";
        mvc.perform(post("/api/v1/auth/register").cookie(csrf.cookie()).header("X-CSRF-TOKEN",csrf.value())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayName\":\"New Member\",\"email\":\""+email.toUpperCase()+"\",\"password\":\"ExamplePass123\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.role").value("MEMBER"))
                .andExpect(jsonPath("$.data.status").value("ACTIVE"));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM users WHERE lower(email)=lower(?) AND role='MEMBER'",Integer.class,email)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM members m JOIN users u ON u.id=m.user_id WHERE lower(u.email)=lower(?) AND m.membership_tier='STANDARD' AND m.order_count=0 AND m.total_spending=0",Integer.class,email)).isEqualTo(1);
        mvc.perform(post("/api/v1/auth/register").cookie(csrf.cookie()).header("X-CSRF-TOKEN",csrf.value())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayName\":\"Duplicate\",\"email\":\""+email.toUpperCase()+"\",\"password\":\"ExamplePass123\"}"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("EMAIL_ALREADY_REGISTERED"));
    }

    @Test
    void passwordResetRequestDoesNotRevealWhetherAnAccountExists() throws Exception {
        Csrf csrf=csrf();
        var known=mvc.perform(post("/api/v1/auth/password-reset/request").cookie(csrf.cookie()).header("X-CSRF-TOKEN",csrf.value())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"member.one@example.test\"}"))
                .andExpect(status().isAccepted()).andReturn();
        var unknown=mvc.perform(post("/api/v1/auth/password-reset/request").cookie(csrf.cookie()).header("X-CSRF-TOKEN",csrf.value())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"unknown-"+UUID.randomUUID()+"@example.test\"}"))
                .andExpect(status().isAccepted()).andReturn();
        assertThat(known.getResponse().getContentAsString()).isEqualTo(unknown.getResponse().getContentAsString());
    }

    @Test
    void passwordResetConsumesTokenAndInvalidatesAccessAndRefreshSessions() throws Exception {
        UUID userId=UUID.randomUUID(), memberId=UUID.randomUUID(), tokenId=UUID.randomUUID(), familyId=UUID.randomUUID();
        String email="reset-member-"+userId+"@example.test", rawToken="one-time-reset-"+UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,role,status,created_at,updated_at) VALUES(?,?,?,'MEMBER','ACTIVE',now(),now())",userId,email,passwordEncoder.encode("OldPassword123"));
        jdbc.update("INSERT INTO members(id,user_id,display_name,registered_at,membership_tier,created_at,updated_at) VALUES(?,?,?,now(),'STANDARD',now(),now())",memberId,userId,"Reset Member");
        jdbc.update("INSERT INTO password_reset_tokens(id,user_id,token_hash,created_at,expires_at) VALUES(?,?,?,?,now()+interval '10 minutes')",tokenId,userId,sha256(rawToken),java.sql.Timestamp.from(java.time.Instant.now()));
        UUID refreshId=UUID.randomUUID();
        jdbc.update("INSERT INTO refresh_token_sessions(id,token_family_id,user_id,token_hash,expires_at,created_at,user_agent) VALUES(?,?,?,?,now()+interval '1 day',now(),'test')",refreshId,familyId,userId,sha256("refresh-"+UUID.randomUUID()));
        Cookie oldAccess=new Cookie("access_token",tokens.createAccessToken(new UserPrincipal(userId,"MEMBER")));
        Csrf csrf=csrf();
        mvc.perform(post("/api/v1/auth/password-reset/confirm").cookie(csrf.cookie()).header("X-CSRF-TOKEN",csrf.value())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"token\":\""+rawToken+"\",\"newPassword\":\"NewPassword456\"}"))
                .andExpect(status().isNoContent());
        String newHash=jdbc.queryForObject("SELECT password_hash FROM users WHERE id=?",String.class,userId);
        assertThat(passwordEncoder.matches("NewPassword456",newHash)).isTrue();
        assertThat(jdbc.queryForObject("SELECT consumed_at IS NOT NULL FROM password_reset_tokens WHERE id=?",Boolean.class,tokenId)).isTrue();
        assertThat(jdbc.queryForObject("SELECT revoked_at IS NOT NULL FROM refresh_token_sessions WHERE id=?",Boolean.class,refreshId)).isTrue();
        mvc.perform(get("/api/v1/auth/me").cookie(oldAccess)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/auth/password-reset/confirm").cookie(csrf.cookie()).header("X-CSRF-TOKEN",csrf.value())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"token\":\""+rawToken+"\",\"newPassword\":\"AnotherPassword789\"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("PASSWORD_RESET_INVALID"));
    }

    @Test
    void adminCanDisableOnlyMemberAndDisabledAccessTokenStopsWorking() throws Exception {
        UUID userId=UUID.randomUUID(), memberId=UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,role,status,created_at,updated_at) VALUES(?,?,?, 'MEMBER','ACTIVE',now(),now())",userId,"member-disable-"+userId+"@example.test",passwordEncoder.encode("MemberPassword123"));
        jdbc.update("INSERT INTO members(id,user_id,display_name,registered_at,membership_tier,created_at,updated_at) VALUES(?,?,?,now(),'STANDARD',now(),now())",memberId,userId,"Disable Test");
        Csrf csrf=csrf();
        var login=mvc.perform(post("/api/v1/auth/login").cookie(csrf.cookie()).header("X-CSRF-TOKEN",csrf.value())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"member-disable-"+userId+"@example.test\",\"password\":\"MemberPassword123\"}"))
                .andExpect(status().isOk()).andReturn();
        Cookie access=login.getResponse().getCookie("access_token");
        mvc.perform(patch("/api/v1/admin/members/"+memberId+"/status").with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user("admin").roles("ADMIN"))
                        .cookie(csrf.cookie()).header("X-CSRF-TOKEN",csrf.value()).contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"DISABLED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("DISABLED"));
        assertThat(jdbc.queryForObject("SELECT status FROM users WHERE id=?",String.class,userId)).isEqualTo("DISABLED");
        mvc.perform(get("/api/v1/auth/me").cookie(access)).andExpect(status().isUnauthorized());
    }

    private String sha256(String value) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
    }

    private Csrf csrf() throws Exception {
        var result=mvc.perform(get("/api/v1/auth/csrf")).andExpect(status().isOk()).andReturn();
        var matcher=Pattern.compile("\\\"csrfToken\\\"\\s*:\\s*\\\"([^\\\"]+)\\\"").matcher(result.getResponse().getContentAsString());
        if(!matcher.find()) throw new AssertionError("CSRF token missing");
        return new Csrf(result.getResponse().getCookie("XSRF-TOKEN"),matcher.group(1));
    }
    private record Csrf(Cookie cookie,String value){}
}
